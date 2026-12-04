import { ForbiddenException, Logger } from '@nestjs/common';
import type { Socket } from 'socket.io';

import type { AuthService, IJwtPayload } from './auth.service';

export const WS_AUTH_ERROR = 'error.socket.auth_error';

export interface ISocketData {
  user?: IJwtPayload;
}

const logger = new Logger('WsAuthMiddleware');

/**
 * Authenticates a socket once, when it connects to the namespace, and keeps
 * the user in `socket.data.user`. Events then trust that identity instead of
 * re-reading the access token: the token in the handshake never changes, so
 * checking it per event would break the socket as soon as it expires, even
 * though the client has refreshed its session in the meantime.
 *
 * With `required: false` an anonymous socket may still connect (it just has
 * no user), e.g. to receive public broadcasts.
 */
export const createWsAuthMiddleware =
  (authService: AuthService, { required }: { required: boolean }) =>
  async (socket: Socket, next: (err?: Error) => void) => {
    const token = authService.extractToken(socket);

    if (!token) {
      return required ? next(new Error(WS_AUTH_ERROR)) : next();
    }

    try {
      (socket.data as ISocketData).user = await authService.verifyToken(token);
      return next();
    } catch (error) {
      if (error instanceof ForbiddenException) {
        return next(new Error(error.message));
      }

      logger.debug(`Auth failed for socket ${socket.id}`);
      return required ? next(new Error(WS_AUTH_ERROR)) : next();
    }
  };
