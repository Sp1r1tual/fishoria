import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { WsException } from '@nestjs/websockets';
import type { Socket } from 'socket.io';

import { AuthService } from '../auth.service';
import { ISocketData, WS_AUTH_ERROR } from '../ws-auth.middleware';

/**
 * Lets an event through when its socket was authenticated on connect
 * (see createWsAuthMiddleware). Only the ban is checked per event, so a ban
 * takes effect at once without tying the socket to the access token's expiry.
 */
@Injectable()
export class WsAuthGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const client = context
      .switchToWs()
      .getClient<Socket & { user?: unknown }>();
    const user = (client.data as ISocketData).user;

    // WsException, not UnauthorizedException: Nest reports anything else
    // as "Internal server error".
    if (!user) {
      throw new WsException(WS_AUTH_ERROR);
    }

    const banReason = await this.authService.getBanReason(user.sub);
    if (banReason) {
      client.disconnect(true);
      throw new WsException(`ACCOUNT_BANNED:::${banReason}`);
    }

    client.user = user;
    return true;
  }
}
