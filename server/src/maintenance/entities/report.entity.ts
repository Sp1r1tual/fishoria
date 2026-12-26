import { Injectable } from '@nestjs/common';

import { PrismaService } from '../../common/prisma/prisma.service';

@Injectable()
export class ReportEntity {
  constructor(private readonly prisma: PrismaService) {}

  async collect(since: Date) {
    const activeBan = {
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
    };
    const [
      players,
      newPlayers,
      notActivated,
      activePlayers,
      newAchievements,
      subscribers,
      bans,
      catches,
      [{ size }],
    ] = await Promise.all([
      this.prisma.user.count({ where: { isActivated: true } }),
      this.prisma.user.count({
        where: { isActivated: true, createdAt: { gte: since } },
      }),
      this.prisma.user.count({ where: { isActivated: false } }),
      this.prisma.playerProfile.count({
        where: { lastLoginAt: { gte: since } },
      }),
      this.prisma.playerAchievement.count({
        where: { createdAt: { gte: since } },
      }),
      this.prisma.newsletterSubscription.count(),
      this.prisma.userBan.count({ where: activeBan }),
      this.prisma.lakeStatistic.aggregate({
        _sum: { totalCaught: true, totalWeight: true },
      }),
      this.prisma.$queryRaw<{ size: number }[]>`
        SELECT pg_database_size(current_database())::float8 AS size`,
    ]);

    return {
      players,
      newPlayers,
      notActivated,
      activePlayers,
      newAchievements,
      subscribers,
      bans,
      caught: catches._sum.totalCaught ?? 0,
      weightKg: catches._sum.totalWeight ?? 0,
      databaseBytes: size,
    };
  }
}
