import { Injectable, BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { PrismaService } from '../../common/prisma/prisma.service';
import { lockProfile } from '../../player/utils/profile-queries.util';

@Injectable()
export class InventoryEntity {
  constructor(private readonly prisma: PrismaService) {}

  async findProfile(userId: string) {
    return this.prisma.playerProfile.findUnique({
      where: { userId },
    });
  }

  async findGearItem(uid: string, profileId: string, itemType?: string) {
    return this.prisma.gearItem.findFirst({
      where: {
        uid,
        profileId,
        ...(itemType && { itemType }),
      },
    });
  }

  async findGearByItemId(profileId: string, itemId: string) {
    return this.prisma.gearItem.findFirst({
      where: { profileId, itemId },
      select: { uid: true },
    });
  }

  async findConsumableItem(
    profileId: string,
    itemId: string,
    itemType: string,
  ) {
    return this.prisma.consumableItem.findFirst({
      where: { profileId, itemId, itemType },
    });
  }

  async updateProfile(
    profileId: string,
    data: Prisma.PlayerProfileUpdateInput,
  ) {
    return this.prisma.playerProfile.update({
      where: { id: profileId },
      data,
    });
  }

  async executeRepairTx(targetUid: string, kitUid: string, profileId: string) {
    await this.prisma.$transaction(async (tx) => {
      await lockProfile(tx, profileId);

      const kit = await tx.gearItem.findUnique({ where: { uid: kitUid } });
      const targetItem = await tx.gearItem.findUnique({
        where: { uid: targetUid },
      });

      if (
        !kit ||
        kit.profileId !== profileId ||
        kit.itemType !== 'repair_kit'
      ) {
        throw new BadRequestException('Invalid repair kit');
      }

      const kitCondition = kit.condition ?? 100;
      if (kitCondition <= 0) {
        throw new BadRequestException('Invalid repair kit');
      }

      if (
        !targetItem ||
        targetItem.profileId !== profileId ||
        targetItem.condition === null ||
        targetItem.condition >= 100
      ) {
        throw new BadRequestException('Invalid target item or fully repaired');
      }

      const needed = 100 - targetItem.condition;
      const repairAmount = Math.min(kitCondition, needed);

      const targetNewCondition = targetItem.condition + repairAmount;
      const kitNewCondition = kitCondition - repairAmount;

      await tx.gearItem.update({
        where: { uid: targetUid },
        data: {
          condition: targetNewCondition,
          isBroken: false,
        },
      });

      if (kitNewCondition <= 0) {
        await tx.gearItem.delete({ where: { uid: kitUid } });
      } else {
        await tx.gearItem.update({
          where: { uid: kitUid },
          data: { condition: kitNewCondition },
        });
      }
    });
  }

  async executeDeleteGearTx(
    uid: string,
    profileId: string,
    updateData: Record<string, string | null>,
  ) {
    await this.prisma.$transaction(async (tx) => {
      await lockProfile(tx, profileId);
      await tx.gearItem.delete({ where: { uid } });

      if (Object.keys(updateData).length > 0) {
        await tx.playerProfile.update({
          where: { id: profileId },
          data: updateData,
        });
      }
    });
  }

  async executeConsumeTx(
    consumableId: string,
    decrementBy: number,
    profileId: string,
  ) {
    await this.prisma.$transaction(async (tx) => {
      await lockProfile(tx, profileId);

      const item = await tx.consumableItem.findUnique({
        where: { id: consumableId },
      });
      if (!item || item.quantity < decrementBy) {
        throw new BadRequestException('Not enough consumable items');
      }

      await tx.consumableItem.update({
        where: { id: consumableId },
        data: { quantity: { decrement: decrementBy } },
      });
    });
  }
}
