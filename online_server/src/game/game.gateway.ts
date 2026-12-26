import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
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
    namespace.use(
      createWsAuthMiddleware(this.authService, { required: false }),
    );

    this.logger.log('Game gateway initialized on /game namespace');
  }

  handleConnection(client: Socket) {
    client.emit('game:world', this.gameService.getWorld());
  }

  private broadcastWorld() {
    this.server.emit('game:world', this.gameService.getWorld());
  }

  @UseGuards(WsAuthGuard, WsRolesGuard)
  @RequireRoles('MODERATOR')
  @SubscribeMessage('game:admin:set_time')
  async handleSetTime(@MessageBody() data: SetTimeDto) {
    await this.gameService.setGameTime(data.hour);
    this.broadcastWorld();
    this.logger.log(`Moderator set the game hour to ${data.hour ?? 'usual'}`);
  }

  @UseGuards(WsAuthGuard, WsRolesGuard)
  @RequireRoles('MODERATOR')
  @SubscribeMessage('game:admin:set_weather')
  async handleSetWeather(@MessageBody() data: SetWeatherDto) {
    await this.gameService.setWeather(data.weather);
    this.broadcastWorld();
    this.logger.log(`Moderator set the weather to ${data.weather}`);
  }
}
