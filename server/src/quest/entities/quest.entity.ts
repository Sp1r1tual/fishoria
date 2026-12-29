import { Injectable, BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { PrismaService } from '../../common/prisma/prisma.service';
import { gainXp } from '../../player/utils/player-experience.util';
import {
  findFullProfile,
  lockProfile,
} from '../../player/utils/profile-queries.util';
import { TRASH_ITEMS } from '../../common/configs/game.config';

export interface IQuestCondition {
  id: string;
  type: string;
  value: string;
  target: number;
  label: string | { uk: string; en: string };
  lakeId?: string;
}

interface ICatchData {
  method: string;
  speciesId: string;
  lakeId: string;
}

const isMet = (
  { type, value, lakeId }: IQuestCondition,
  caught: ICatchData,
): boolean => {
  const isTrash = TRASH_ITEMS.includes(caught.speciesId);
  switch (type) {
    case 'CATCH_METHOD':
      return !isTrash && value.toLowerCase() === caught.method.toLowerCase();
    case 'CATCH_SPECIES':
      return value === caught.speciesId;
    case 'CATCH_SPECIES_ON_LAKE':
      return value === caught.speciesId && lakeId === caught.lakeId;
    case 'CATCH_TRASH':
      return isTrash;
    default:
      return false;
  }
};

@Injectable()
export class QuestEntity {
  constructor(private readonly prisma: PrismaService) {}

  async findAllQuestsWithTranslations(language: string) {
    return this.prisma.quest.findMany({
      include: {
        translations: {
          where: { language },
        },
      },
    });
  }

  async findPlayerQuestsOnly(userId: string) {
    return this.prisma.playerProfile.findUnique({
      where: { userId },
      select: {
        playerQuests: true,
      },
    });
  }

  async findProfile(userId: string) {
    return this.prisma.playerProfile.findUnique({
      where: { userId },
    });
  }

  async executeClaimRewardTx(playerQuestId: string, profileId: string) {
    await this.prisma.$transaction(async (tx) => {
      await lockProfile(tx, profileId);

      const playerQuest = await tx.playerQuest.findUnique({
        where: { id: playerQuestId },
        include: { quest: true },
      });

      if (!playerQuest || playerQuest.profileId !== profileId) {
        throw new BadRequestException('Quest not found for this player');
      }

      if (!playerQuest.isCompleted) {
        throw new BadRequestException('Quest is not completed yet');
      }

      if (playerQuest.isClaimed) {
        throw new BadRequestException('Reward already claimed');
      }

      const currentProfile = await tx.playerProfile.findUnique({
        where: { id: profileId },
      });
      if (!currentProfile) {
        throw new BadRequestException('Profile not found');
      }

      await tx.playerQuest.update({
        where: { id: playerQuestId },
        data: { isClaimed: true },
      });

      await tx.playerProfile.update({
        where: { id: profileId },
        data: {
          ...gainXp(currentProfile, playerQuest.quest.xpReward),
          money: { increment: playerQuest.quest.moneyReward },
        },
      });
    });

    return findFullProfile(this.prisma, profileId);
  }

  async updateQuestProgress(
    tx: Prisma.TransactionClient,
    profileId: string,
    caught: ICatchData,
  ) {
    const activeQuests = await tx.playerQuest.findMany({
      where: { profileId, isCompleted: false },
      include: { quest: true },
    });

    for (const pq of activeQuests) {
      const conditions =
        (pq.quest.conditions as unknown as IQuestCondition[]) || [];
      const progress = (pq.progress as Record<string, number>) || {};

      let isUpdated = false;
      for (const condition of conditions) {
        const done = progress[condition.id] || 0;
        if (done >= condition.target || !isMet(condition, caught)) continue;
        progress[condition.id] = done + 1;
        isUpdated = true;
      }
      if (!isUpdated) continue;

      await tx.playerQuest.update({
        where: { id: pq.id },
        data: {
          progress,
          isCompleted: conditions.every(
            ({ id, target }) => (progress[id] || 0) >= target,
          ),
        },
      });
    }
  }
}
