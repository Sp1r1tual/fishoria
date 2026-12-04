import {
  Injectable,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Socket } from 'socket.io';

import { RedisService } from '../common/redis/redis.service';

export interface IJwtPayload {
  sub: string;
  email: string;
  role: string;
  language: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly redis: RedisService,
  ) {}

  /** Ban reason if the user is banned right now, otherwise null. */
  async getBanReason(userId: string): Promise<string | null> {
    const reason = await this.redis.get(`ban:${userId}`);
    return reason ? String(reason) : null;
  }

  /** Access token from the socket handshake: auth payload, header or cookie. */
  extractToken(socket: Socket): string | null {
    const authToken = socket.handshake?.auth?.token;
    if (typeof authToken === 'string' && authToken) return authToken;

    const header = socket.handshake?.headers?.authorization;
    if (header?.startsWith('Bearer ')) return header.slice(7);

    const cookieHeader = socket.handshake?.headers?.cookie;
    const match = cookieHeader?.match(/(?:^|;\s*)Authentication=([^;]*)/);
    return match?.[1] ? decodeURIComponent(match[1]) : null;
  }

  async verifyToken(token: string): Promise<IJwtPayload> {
    try {
      const payload = await this.jwtService.verifyAsync<IJwtPayload>(token);

      const banReason = await this.getBanReason(payload.sub);
      if (banReason) {
        throw new ForbiddenException(`ACCOUNT_BANNED:::${banReason}`);
      }

      return payload;
    } catch (error) {
      if (error instanceof ForbiddenException) {
        throw error;
      }
      throw new UnauthorizedException('Invalid token');
    }
  }
}
