import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Logger, UseFilters, UsePipes, UseGuards } from '@nestjs/common';
import { Namespace, Server, Socket } from 'socket.io';
import { ZodValidationPipe } from 'nestjs-zod';

import type { IChatUser } from './types/chat.types';
import { WsAuthGuard } from '../auth/guards/ws-auth.guard';

import { ChatService } from './chat.service';
import { FriendsService } from '../friends/friends.service';
import { AuthService, type IJwtPayload } from '../auth/auth.service';
import {
  createWsAuthMiddleware,
  type ISocketData,
} from '../auth/ws-auth.middleware';

import { JoinDto } from './dto/join.dto';
import { SendMessageDto } from './dto/send-message.dto';
import { DeleteMessageDto } from './dto/delete-message.dto';
import { CatchEventDto } from './dto/catch-event.dto';
import { MarkReadDto } from './dto/mark-read.dto';

import { WS_GATEWAY_OPTIONS } from '../common/configs/ws.config';
import { Cooldown } from '../common/utils/cooldown';
import { WsExceptionsFilter } from '../common/filters/ws-exceptions.filter';

const CATCH_EVENT_COOLDOWN_MS = 5000;

interface ISocketMeta {
  user: IChatUser;
  lakeId: string;
}

interface IAuthenticatedSocket extends Socket {
  user: IJwtPayload;
}

@WebSocketGateway({ ...WS_GATEWAY_OPTIONS, namespace: '/chat' })
@UseFilters(new WsExceptionsFilter())
export class ChatGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  private readonly logger = new Logger(ChatGateway.name);
  private readonly socketMeta = new Map<string, ISocketMeta>();
  private readonly lastMove = new Map<string, symbol>();
  private readonly catchCooldown = new Cooldown(CATCH_EVENT_COOLDOWN_MS);

  @WebSocketServer()
  server: Server;

  constructor(
    private readonly chatService: ChatService,
    private readonly authService: AuthService,
    private readonly friendsService: FriendsService,
  ) {}

  afterInit(namespace: Namespace) {
    namespace.use(createWsAuthMiddleware(this.authService, { required: true }));

    this.logger.log('Chat gateway initialized on /chat namespace');
  }

  async handleConnection(client: Socket) {
    this.logger.debug(`Client connected to chat: ${client.id}`);
    await this.broadcastAllLakesStats();
  }

  async handleDisconnect(client: Socket) {
    this.lastMove.delete(client.id);
    const meta = this.socketMeta.get(client.id);
    if (!meta) return;

    const { user, lakeId } = meta;

    // The exceptions filter does not cover lifecycle hooks: a Redis failure
    // here would be an unhandled rejection and stop the process.
    try {
      await this.leaveLake(client.id, meta);
    } catch (error) {
      this.logger.error(`Failed to clean up after ${client.id}`, error);
    }

    this.logger.debug(
      `User ${user.username} left lake ${lakeId} (${client.id})`,
    );
  }

  private async detachSocket(socketId: string, userId: string, lakeId: string) {
    this.socketMeta.delete(socketId);

    const stillInLake = [...this.socketMeta.values()].some(
      (m) => m.user.id === userId && m.lakeId === lakeId,
    );
    if (!stillInLake) {
      await this.chatService.removeOnlineUser(lakeId, userId);
    }
  }

  private async leaveLake(socketId: string, { user, lakeId }: ISocketMeta) {
    await this.detachSocket(socketId, user.id, lakeId);
    await this.sendRoomState(lakeId);
    await this.broadcastAllLakesStats();
  }

  private async sendRoomState(lakeId: string) {
    const roomState = await this.chatService.getLakeRoomState(lakeId);
    this.server.to(lakeId).emit('chat:room_state', roomState);
  }

  private async broadcastAllLakesStats() {
    const stats = await this.chatService.getAllLakesOnlineCount();
    this.server.emit('chat:all_lakes_stats', stats);
  }

  @UseGuards(WsAuthGuard)
  @UsePipes(new ZodValidationPipe())
  @SubscribeMessage('chat:join')
  async handleJoin(
    @ConnectedSocket() client: IAuthenticatedSocket,
    @MessageBody() payload: JoinDto,
  ) {
    const { lakeId } = payload;
    const userId = client.user.sub;

    const move = Symbol(lakeId);
    this.lastMove.set(client.id, move);

    const chatUser = await this.chatService.getUser(userId);
    // The player has left or gone offline in the meantime. Going on would keep
    // them in the online list of the lake for good.
    if (this.lastMove.get(client.id) !== move) return;

    if (!chatUser) {
      client.emit('chat:error', { message: 'User not found' });
      return;
    }

    const existing = this.socketMeta.get(client.id);
    if (existing) {
      await this.detachSocket(client.id, chatUser.id, existing.lakeId);
      client.leave(existing.lakeId);

      await this.sendRoomState(existing.lakeId);
    }

    client.join(lakeId);
    this.socketMeta.set(client.id, { user: chatUser, lakeId });

    await this.chatService.addOnlineUser(lakeId, chatUser);

    const [history, roomState, readPointers] = await Promise.all([
      this.chatService.getHistory(lakeId),
      this.chatService.getLakeRoomState(lakeId),
      this.chatService.getLastReadPointers(lakeId, userId),
    ]);

    client.emit('chat:history', {
      ...history,
      readPointers,
    });
    this.server.to(lakeId).emit('chat:room_state', roomState);
    await this.broadcastAllLakesStats();

    this.server.to(lakeId).emit('chat:user_joined', {
      user: chatUser.username,
      lakeId,
      timestamp: new Date().toISOString(),
    });

    this.logger.debug(
      `User ${chatUser.username} joined lake ${lakeId} (${client.id})`,
    );
  }

  /**
   * Which friends are in the game now, and at which lake (`null`: in the
   * menu). Nobody but friends learns it.
   */
  @UseGuards(WsAuthGuard)
  @SubscribeMessage('chat:friends_online')
  async handleFriendsOnline(
    @ConnectedSocket() client: IAuthenticatedSocket,
  ): Promise<Record<string, string | null>> {
    const friendIds = new Set(
      await this.friendsService.getFriendIds(client.user.sub),
    );
    const online: Record<string, string | null> = {};
    if (friendIds.size === 0) return online;

    // A gateway with a namespace gets the namespace here, not the server.
    const { sockets } = this.server as unknown as Namespace;
    for (const socket of sockets.values()) {
      const id = (socket.data as ISocketData).user?.sub;
      if (!id || !friendIds.has(id)) continue;
      // One of several open tabs may be at a lake.
      online[id] = this.socketMeta.get(socket.id)?.lakeId ?? online[id] ?? null;
    }
    return online;
  }

  @UseGuards(WsAuthGuard)
  @SubscribeMessage('chat:leave')
  async handleLeave(@ConnectedSocket() client: IAuthenticatedSocket) {
    this.lastMove.delete(client.id);
    const meta = this.socketMeta.get(client.id);
    if (!meta) return;

    const { user, lakeId } = meta;
    client.leave(lakeId);

    await this.leaveLake(client.id, meta);

    this.logger.debug(
      `User ${user.username} explicitly left lake ${lakeId} (${client.id})`,
    );
  }

  @UseGuards(WsAuthGuard)
  @UsePipes(new ZodValidationPipe())
  @SubscribeMessage('chat:send_message')
  async handleMessage(
    @ConnectedSocket() client: IAuthenticatedSocket,
    @MessageBody() payload: SendMessageDto,
  ): Promise<{ ok: boolean }> {
    const meta = this.socketMeta.get(client.id);
    if (!meta) return { ok: false };

    const { user, lakeId } = meta;
    const message = await this.chatService.createChatMessage(
      user,
      lakeId,
      payload,
    );
    if (!message) return { ok: false };

    this.server.to(lakeId).emit('chat:message', message);
    return { ok: true };
  }

  @UseGuards(WsAuthGuard)
  @UsePipes(new ZodValidationPipe())
  @SubscribeMessage('chat:delete_message')
  async handleDeleteMessage(
    @ConnectedSocket() client: IAuthenticatedSocket,
    @MessageBody() payload: DeleteMessageDto,
  ) {
    const meta = this.socketMeta.get(client.id);
    if (!meta) return;

    const { user, lakeId } = meta;
    const deleted = await this.chatService.deleteMessage(
      lakeId,
      payload.messageId,
      user,
    );

    if (deleted) {
      this.server.to(lakeId).emit('chat:message_deleted', {
        messageId: payload.messageId,
      });
    }
  }

  @UseGuards(WsAuthGuard)
  @UsePipes(new ZodValidationPipe())
  @SubscribeMessage('chat:catch_event')
  async handleCatchEvent(
    @ConnectedSocket() client: IAuthenticatedSocket,
    @MessageBody() payload: CatchEventDto,
  ) {
    const meta = this.socketMeta.get(client.id);
    if (!meta) {
      client.emit('chat:error', { message: 'Not authenticated in chat' });
      return;
    }

    if (!this.catchCooldown.tryUse(meta.user.id)) {
      this.logger.warn(`User ${meta.user.username} spammed catch events`);
      return;
    }

    // Only into the lake this socket has joined, never the one it names.
    const lakeId = meta.lakeId;
    if (payload.lakeId !== lakeId) {
      this.logger.warn(
        `User ${meta.user.username} sent a catch event for another lake`,
      );
      return;
    }

    const catchMessage = this.chatService.createCatchEvent(meta.user, {
      ...payload,
      lakeId,
    });
    this.server.to(lakeId).emit('chat:event', catchMessage);
  }

  @UseGuards(WsAuthGuard)
  @UsePipes(new ZodValidationPipe())
  @SubscribeMessage('chat:mark_read')
  async handleMarkRead(
    @ConnectedSocket() client: IAuthenticatedSocket,
    @MessageBody() payload: MarkReadDto,
  ) {
    const userId = client.user.sub;
    await this.chatService.markAsRead(
      payload.lakeId,
      userId,
      payload.messageId,
      payload.type,
    );
  }
}
