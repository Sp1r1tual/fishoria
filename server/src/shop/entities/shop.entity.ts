import { Injectable, BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { PrismaService } from '../../common/prisma/prisma.service';
import {
  addConsumable,
  lockProfile,
} from '../../player/utils/profile-queries.util';
import { getFishSellPrice } from '../../common/configs/prices.config';

@Injectable()
export class ShopEntity {
  constructor(private readonly prisma: PrismaService) {}

  async findProfile(userId: string) {
    return this.prisma.playerProfile.findUnique({
      where: { userId },
    });
  }

  async executeBuyConsumableTx(
    profileId: string,
    price: number,
    itemId: string,
    itemType: string,
    qty: number,
  ) {
    await this.prisma.$transaction(async (tx) => {
      await this.lockBuyer(tx, profileId, price);

      await tx.playerProfile.update({
        where: { id: profileId },
        data: { money: { decrement: price } },
      });

      await addConsumable(tx, profileId, { itemId, itemType, quantity: qty });
    });
  }

  private async lockBuyer(
    tx: Prisma.TransactionClient,
    profileId: string,
    price: number,
  ) {
    await lockProfile(tx, profileId);

    const profile = await tx.playerProfile.findUnique({
      where: { id: profileId },
    });
    if (!profile || profile.money < price) {
      throw new BadRequestException('Not enough money');
    }
    return profile;
  }

  async executeBuyGearTx(
    profileId: string,
    price: number,
    itemId: string,
    itemType: string,
    qty: number,
    maxOwned?: number,
  ) {
    await this.prisma.$transaction(async (tx) => {
      const profile = await this.lockBuyer(tx, profileId, price);

      // Ownership is checked under the lock: a double click sends two requests
      // at once, and both would pass a check made before it.
      if (itemId === 'echo_sounder' && profile.hasEchoSounder) {
        throw new BadRequestException('Echo sounder already owned');
      }

      if (maxOwned !== undefined) {
        const owned = await tx.gearItem.count({
          where: { profileId, itemId, isBroken: false },
        });
        if (owned + qty > maxOwned) {
          throw new BadRequestException('shop.errors.freeItemOwned');
        }
      }

      const updateData: Prisma.PlayerProfileUpdateInput = {
        money: { decrement: price },
      };

      if (itemId === 'echo_sounder') {
        updateData.hasEchoSounder = true;
      }

      await tx.playerProfile.update({
        where: { id: profileId },
        data: updateData,
      });

      if (itemId !== 'echo_sounder') {
        await tx.gearItem.createMany({
          data: Array.from({ length: qty }, () => ({
            profileId,
            itemType: itemId === 'repair_kit' ? 'repair_kit' : itemType,
            itemId,
            condition:
              itemType === 'rod' ||
              itemType === 'reel' ||
              itemId === 'repair_kit'
                ? 100
                : null,
            meters: itemType === 'line' ? 300 : null,
          })),
        });
      }
    });
  }

  async executeSellAllFishTx(profileId: string) {
    await this.prisma.$transaction(async (tx) => {
      await lockProfile(tx, profileId);

      const catches = await tx.fishCatch.findMany({
        where: { profileId, isReleased: false },
      });

      const total = catches.reduce(
        (sum, f) => sum + getFishSellPrice(f.speciesId, f.weight),
        0,
      );

      await tx.fishCatch.deleteMany({
        where: { profileId, isReleased: false },
      });

      await tx.playerProfile.update({
        where: { id: profileId },
        data: { money: { increment: total } },
      });
    });
  }
}
