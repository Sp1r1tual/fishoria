import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  OnGatewayConnection,
  OnGatewayInit,
} from '@nestjs/websockets';
import { Logger, UseFilters, UseGuards, UsePipes } from '@nestjs/common';
import { Namespace, Server, Socket } from 'socket.io';
import { ZodValidationPipe } from 'nestjs-zod';

import { GameService } from './game.service';
import { WsAuthGuard } from '../auth/guards/ws-auth.guard';
import { AuthService } from '../auth/auth.service';
import { createWsAuthMiddleware } from '../auth/ws-auth.middleware';
import { RequireRoles, WsRolesGuard } from '../auth/guards/ws-roles.guard';

import { SetTimeDto } from './dto/set-time.dto';
import { WS_GATEWAY_OPTIONS } from '../common/configs/ws.config';
import { WsExceptionsFilter } from '../common/filters/ws-exceptions.filter';
import { SetWeatherDto } from './dto/set-weather.dto';

@WebSocketGateway({ ...WS_GATEWAY_OPTIONS, namespace: '/game' })
@UseFilters(new WsExceptionsFilter())
@UsePipes(new ZodValidationPipe())
export class GameGateway implements OnGatewayInit, OnGatewayConnection {
  private readonly logger = new Logger(GameGateway.name);

  @WebSocketServer()
  server: Server;

  constructor(
    private readonly gameService: GameService,
    private readonly authService: AuthService,
  ) {}

  afterInit(namespace: Namespace) {
    // Time and weather sync is public; only admin events need a user.
    namespace.use(
      createWsAuthMiddleware(this.authService, { required: false }),
    );

    this.logger.log('Game gateway initialized on /game namespace');

    setInterval(() => {
      const changed = this.gameService.updateStateIfNecessary();
      if (changed) {
        this.broadcastGameState();
      }
    }, 3000);
  }

  handleConnection(client: Socket) {
    client.emit('game:sync', this.gameService.getGameState());
  }

  private broadcastGameState() {
    this.server.emit('game:sync', this.gameService.getGameState());
  }

  @UseGuards(WsAuthGuard, WsRolesGuard)
  @RequireRoles('MODERATOR')
  @SubscribeMessage('game:admin:set_time')
  handleSetTime(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: SetTimeDto,
  ) {
    this.gameService.setGameTime(data.hour);
    this.broadcastGameState();
    this.logger.log(`Admin/Moderator set game time to ${data.hour}:00`);
  }

  @UseGuards(WsAuthGuard, WsRolesGuard)
  @RequireRoles('MODERATOR')
  @SubscribeMessage('game:admin:set_weather')
  handleSetWeather(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: SetWeatherDto,
  ) {
    this.gameService.setWeather(data.weather);
    this.broadcastGameState();
    this.logger.log(`Admin/Moderator set weather to ${data.weather}`);
  }
}
