import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';

import { ClosureService } from './closure.service';
import { OPEN_WHEN_CLOSED_KEY } from './decorators/open-when-closed.decorator';

/** The client knows it too: see closure.util.ts there. */
export const GAME_CLOSED = 'GAME_CLOSED';

/** During technical works only moderators get into the game. */
@Injectable()
export class ClosureGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly closure: ClosureService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isOpen = this.reflector.getAllAndOverride<boolean>(
      OPEN_WHEN_CLOSED_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (isOpen || !(await this.closure.isClosed())) return true;

    const role = await this.getRole(context.switchToHttp().getRequest());
    // No session, or an expired one: the route itself asks to sign in. Refused
    // here, a moderator would never get to refresh the token.
    if (!role || role === 'MODERATOR') return true;

    throw new ServiceUnavailableException(GAME_CLOSED);
  }

  /** The global guards run before the ones that fill `request.user`. */
  private async getRole(request: Request): Promise<string | null> {
    const token: string | undefined =
      request.cookies?.Authentication ??
      /^Bearer (.+)$/.exec(request.headers.authorization ?? '')?.[1];
    if (!token) return null;

    try {
      const { role } = await this.jwtService.verifyAsync<{ role: string }>(
        token,
        { secret: this.configService.get<string>('JWT_SECRET') },
      );
      return role;
    } catch {
      return null;
    }
  }
}
