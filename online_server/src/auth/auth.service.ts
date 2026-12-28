import {
  Injectable,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Socket } from 'socket.io';

import { PrismaService } from '../common/prisma/prisma.service';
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
    private readonly prisma: PrismaService,
  ) {}

  async getBanReason(userId: string): Promise<string | null> {
    return this.redis.attempt<string | null>(
      async () => {
        const reason = await this.redis.get(`ban:${userId}`);
        return reason ? String(reason) : null;
      },
      async () => {
        const ban = await this.prisma.userBan.findFirst({
          where: {
            userId,
            OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
          },
        });
        return ban?.reason ?? null;
      },
    );
  }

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
