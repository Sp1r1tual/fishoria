import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { PrismaService } from '../../common/prisma/prisma.service';

type AchievementCode = 'reckless' | 'sportsman_fisher' | 'on_the_edge';

@Injectable()
export class AchievementEntity {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(language: string) {
    return this.prisma.achievement.findMany({
      include: {
        translations: {
          where: { language },
        },
      },
      orderBy: { order: 'asc' },
    });
  }

  /** Does nothing when the player already has it. */
  async award(
    tx: Prisma.TransactionClient,
    profileId: string,
    code: AchievementCode,
  ) {
    const achievement = await tx.achievement.findUnique({ where: { code } });
    if (!achievement) return;

    const achievementId = achievement.id;
    const awarded = await tx.playerAchievement.findUnique({
      where: { profileId_achievementId: { profileId, achievementId } },
    });
    if (awarded) return;

    await tx.playerAchievement.create({ data: { profileId, achievementId } });
  }
}
