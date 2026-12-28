import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { PrismaService } from '../../common/prisma/prisma.service';
import { getActiveBanFilter } from '../../common/utils/ban.util';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

@Injectable()
export class AdminEntity {
  constructor(private readonly prisma: PrismaService) {}

  async createBan(data: Prisma.UserBanCreateInput) {
    return this.prisma.userBan.create({ data });
  }

  async deleteBansByUser(userId: string) {
    return this.prisma.userBan.deleteMany({ where: { userId } });
  }

  async deleteRefreshTokensByUser(userId: string) {
    return this.prisma.refreshToken.deleteMany({ where: { userId } });
  }

  async findUserById(id: string) {
    return this.prisma.user.findUnique({ where: { id } });
  }

  /** By a part of the name or email, or by the whole id. Newest first. */
  async findPlayers(query: string, isBanned: boolean, limit: number) {
    const contains = { contains: query, mode: 'insensitive' as const };

    return this.prisma.user.findMany({
      where: {
        ...(UUID.test(query)
          ? { id: query.toLowerCase() }
          : query && { OR: [{ username: contains }, { email: contains }] }),
        ...(isBanned && { bans: { some: getActiveBanFilter() } }),
      },
      select: {
        id: true,
        username: true,
        email: true,
        role: true,
        isActivated: true,
        createdAt: true,
        profile: { select: { level: true, money: true, lastLoginAt: true } },
        bans: {
          where: getActiveBanFilter(),
          select: { reason: true, expiresAt: true },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }
}
