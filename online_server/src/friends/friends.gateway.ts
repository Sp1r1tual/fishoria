import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { UseFilters, UseGuards, UsePipes } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { ZodValidationPipe } from 'nestjs-zod';

import type { IJwtPayload } from '../auth/auth.service';
import { WsAuthGuard } from '../auth/guards/ws-auth.guard';
import type { ISocketData } from '../auth/ws-auth.middleware';
import { WS_GATEWAY_OPTIONS } from '../common/configs/ws.config';
import { WsExceptionsFilter } from '../common/filters/ws-exceptions.filter';
import { Cooldown } from '../common/utils/cooldown';

import { DirectMessageDto } from './dto/direct-message.dto';
import { FriendDto } from './dto/friend.dto';
import { FriendsService } from './friends.service';

const MESSAGE_COOLDOWN_MS = 700;
const NOTICE_COOLDOWN_MS = 1000;

interface IAuthenticatedSocket extends Socket {
  user: IJwtPayload;
}

/** All the sockets of one player: a phone and a computer, or several tabs. */
const getRoom = (userId: string) => `user:${userId}`;

/**
 * Shares the namespace with ChatGateway, which lets in signed-in players only.
 */
@WebSocketGateway({ ...WS_GATEWAY_OPTIONS, namespace: '/chat' })
@UseFilters(new WsExceptionsFilter())
export class FriendsGateway implements OnGatewayConnection {
  private readonly messageCooldown = new Cooldown(MESSAGE_COOLDOWN_MS);
  private readonly noticeCooldown = new Cooldown(NOTICE_COOLDOWN_MS);

  @WebSocketServer()
  server: Server;

  constructor(private readonly friendsService: FriendsService) {}

  async handleConnection(client: Socket) {
    const user = (client.data as ISocketData).user;
    if (user) await client.join(getRoom(user.sub));
  }

  /**
   * The API has changed something between two players, and the other one should
   * ask for the lists again. There is nothing in the notice to believe or not.
   */
  @UseGuards(WsAuthGuard)
  @UsePipes(new ZodValidationPipe())
  @SubscribeMessage('friends:notify')
  handleNotify(
    @ConnectedSocket() client: IAuthenticatedSocket,
    @MessageBody() { friendId }: FriendDto,
  ) {
    // By pairs: one may answer several requests in a second.
    const pair = `${client.user.sub}:${friendId}`;
    if (!this.noticeCooldown.tryUse(pair)) return;
    this.server.to(getRoom(friendId)).emit('friends:changed');
  }

  @UseGuards(WsAuthGuard)
  @SubscribeMessage('dm:unread')
  async handleUnread(@ConnectedSocket() client: IAuthenticatedSocket) {
    return this.friendsService.getUnread(client.user.sub);
  }

  @UseGuards(WsAuthGuard)
  @UsePipes(new ZodValidationPipe())
  @SubscribeMessage('dm:history')
  async handleHistory(
    @ConnectedSocket() client: IAuthenticatedSocket,
    @MessageBody() { friendId }: FriendDto,
  ) {
    return this.friendsService.getMessages(client.user.sub, friendId);
  }

  @UseGuards(WsAuthGuard)
  @UsePipes(new ZodValidationPipe())
  @SubscribeMessage('dm:send')
  async handleSend(
    @ConnectedSocket() client: IAuthenticatedSocket,
    @MessageBody() { friendId, text }: DirectMessageDto,
  ): Promise<{ ok: boolean }> {
    const userId = client.user.sub;
    if (!(await this.friendsService.areFriends(userId, friendId))) {
      return { ok: false };
    }
    if (!this.messageCooldown.tryUse(userId)) return { ok: false };

    const message = await this.friendsService.createMessage(
      userId,
      friendId,
      text,
    );
    this.server
      .to([getRoom(userId), getRoom(friendId)])
      .emit('dm:message', { ...message, recipientId: friendId });
    return { ok: true };
  }

  @UseGuards(WsAuthGuard)
  @UsePipes(new ZodValidationPipe())
  @SubscribeMessage('dm:read')
  async handleRead(
    @ConnectedSocket() client: IAuthenticatedSocket,
    @MessageBody() { friendId }: FriendDto,
  ) {
    const userId = client.user.sub;
    const ids = await this.friendsService.markRead(userId, friendId);
    // The other tabs of the same player have it read too.
    client.to(getRoom(userId)).emit('dm:read', { friendId });
    if (ids.length > 0) {
      this.server
        .to(getRoom(friendId))
        .emit('dm:seen', { friendId: userId, ids });
    }
  }
}
