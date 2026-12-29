import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { PlayerProfile, Prisma } from '@prisma/client';

import { PrismaService } from '../../common/prisma/prisma.service';
import { isLure } from '../../common/utils/lure.util';
import { QuestEntity } from '../../quest/entities/quest.entity';
import { AchievementEntity } from '../../achievements/entities/achievement.entity';
import { PlayerEntity } from '../../player/entities/player.entity';
import { EQUIPPED_FIELDS } from '../../player/constants/player.constants';
import {
  findFullProfile,
  lockProfile,
} from '../../player/utils/profile-queries.util';
import { CatchDto } from '../dto/catch.dto';
import { BreakDto } from '../dto/break-gear.dto';

export type VerifiedCatch = Omit<
  CatchDto,
  'maxWeight' | 'sizeRank' | 'isReleased' | 'rodDamage' | 'reelDamage'
> & {
  isReleased: boolean;
  isTrash: boolean;
  isTrophy: boolean;
  rodDamage: number;
  reelDamage: number;
  tackleStrengthExceeded: boolean;
};

type EquippedGear = Pick<
  PlayerProfile,
  'id' | (typeof EQUIPPED_FIELDS)[keyof typeof EQUIPPED_FIELDS]
>;

/** A shorter line is thrown away. */
const MIN_LINE_METERS = 10;

const toNumbers = (json?: Prisma.JsonValue) => ({
  ...(json as Record<string, number> | null | undefined),
});

/** Shorter than the quickest honest catch: about 3 s from cast to shore. */
const CATCH_COOLDOWN_MS = 2000;

@Injectable()
export class GameEntity {
  constructor(
    private readonly prisma: PrismaService,
    private readonly questEntity: QuestEntity,
    private readonly achievementEntity: AchievementEntity,
    private readonly playerEntity: PlayerEntity,
  ) {}

  async findProfile(userId: string) {
    return this.prisma.playerProfile.findUnique({
      where: { userId },
    });
  }

  async findProfileWithGear(userId: string) {
    return this.prisma.playerProfile.findUnique({
      where: { userId },
      include: { gearItems: true },
    });
  }

  async hasFishedAt(profileId: string, lakeId: string): Promise<boolean> {
    const stat = await this.prisma.lakeStatistic.findUnique({
      where: { profileId_lakeId: { profileId, lakeId } },
      select: { id: true },
    });
    return stat !== null;
  }

  async findUser(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, language: true },
    });
  }

  async executeCatchFishTx(
    profile: PlayerProfile,
    body: VerifiedCatch,
    xpGain: number,
  ) {
    const profileId = profile.id;

    await this.prisma.$transaction(async (tx) => {
      await lockProfile(tx, profileId);

      const cooldownStart = new Date(Date.now() - CATCH_COOLDOWN_MS);
      await this.refuseTooFastCatch(tx, profileId, cooldownStart);
      await this.refuseCatchWithoutBait(tx, profileId, body.baitUsed);

      // Released fish and trash are only kept for the cooldown check above;
      // drop the older ones so the table does not grow forever.
      await tx.fishCatch.deleteMany({
        where: {
          profileId,
          isReleased: true,
          caughtAt: { lt: cooldownStart },
        },
      });

      await tx.fishCatch.create({
        data: {
          profileId,
          speciesId: body.speciesId,
          speciesName: body.speciesName,
          weight: body.weight,
          length: body.length,
          lakeId: body.lakeId,
          lakeName: body.lakeName,
          baitUsed: body.baitUsed,
          method: body.method,
          isReleased: body.isReleased,
        },
      });

      await this.questEntity.updateQuestProgress(tx, profileId, {
        method: body.method,
        speciesId: body.speciesId,
        lakeId: body.lakeId,
      });

      if (!isLure(body.baitUsed)) {
        await this.spendBait(tx, profileId, body.baitUsed);
      }

      await this.playerEntity.addXp(tx, profileId, xpGain);

      // Re-read under the lock: an equip may have landed since `profile` was read.
      const current = await tx.playerProfile.findUnique({
        where: { id: profileId },
      });
      if (current) {
        await this.wearGear(tx, current, 'rod', body.rodDamage);
        await this.wearGear(tx, current, 'reel', body.reelDamage);
      }

      if (!body.isTrash) await this.addToLakeStatistic(tx, profileId, body);

      if (body.isTrophy) {
        await this.achievementEntity.award(tx, profileId, 'sportsman_fisher');
      }
      if (body.tackleStrengthExceeded) {
        await this.achievementEntity.award(tx, profileId, 'on_the_edge');
      }
    });

    return findFullProfile(this.prisma, profileId);
  }

  async executeBreakGearTx({ id: profileId }: PlayerProfile, body: BreakDto) {
    const { type, baitId } = body;
    const isRigLost = type === 'line' || type === 'hook';

    await this.prisma.$transaction(async (tx) => {
      await lockProfile(tx, profileId);

      const profile = await tx.playerProfile.findUnique({
        where: { id: profileId },
      });
      if (!profile) return;

      if (type !== 'rod') {
        await this.wearGear(tx, profile, 'rod', body.rodDamage);
      }
      if (type !== 'reel') {
        await this.wearGear(tx, profile, 'reel', body.reelDamage);
      }

      if (isRigLost) await this.loseHook(tx, profile);
      if (baitId && (isRigLost || type === 'bait')) {
        await this.spendBait(tx, profileId, baitId);
      }
      if (type === 'line') await this.loseLine(tx, profile, body.lostMeters);

      let isBroken = isRigLost;
      if (type === 'rod' || type === 'reel') {
        isBroken = await this.breakEquipped(tx, profile, type);
      }
      if (isBroken) {
        await this.achievementEntity.award(tx, profileId, 'reckless');
      }
    });

    return findFullProfile(this.prisma, profileId);
  }

  private async refuseTooFastCatch(
    tx: Prisma.TransactionClient,
    profileId: string,
    cooldownStart: Date,
  ) {
    // Selling deletes the kept fish, so the catch itself may be gone. The
    // lake statistics are written only by a catch and survive the sale.
    const recent =
      (await tx.fishCatch.findFirst({
        where: { profileId, caughtAt: { gte: cooldownStart } },
        select: { id: true },
      })) ??
      (await tx.lakeStatistic.findFirst({
        where: { profileId, updatedAt: { gte: cooldownStart } },
        select: { id: true },
      }));

    if (recent) {
      throw new HttpException(
        'game.errors.catchTooFast',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  private async refuseCatchWithoutBait(
    tx: Prisma.TransactionClient,
    profileId: string,
    baitId: string,
  ) {
    const owned = isLure(baitId)
      ? await tx.gearItem.findFirst({
          where: { profileId, itemId: baitId },
          select: { uid: true },
        })
      : await tx.consumableItem.findFirst({
          where: {
            profileId,
            itemId: baitId,
            itemType: 'bait',
            quantity: { gt: 0 },
          },
          select: { id: true },
        });

    if (!owned) throw new BadRequestException('game.errors.invalidCatch');
  }

  private async spendBait(
    tx: Prisma.TransactionClient,
    profileId: string,
    baitId: string,
  ) {
    await tx.consumableItem.updateMany({
      where: {
        profileId,
        itemId: baitId,
        itemType: 'bait',
        quantity: { gt: 0 },
      },
      data: { quantity: { decrement: 1 } },
    });
  }

  private async unequip(
    tx: Prisma.TransactionClient,
    profileId: string,
    slot: keyof typeof EQUIPPED_FIELDS,
  ) {
    await tx.playerProfile.update({
      where: { id: profileId },
      data: { [EQUIPPED_FIELDS[slot]]: null },
    });
  }

  private async wearGear(
    tx: Prisma.TransactionClient,
    profile: EquippedGear,
    slot: 'rod' | 'reel',
    damage = 0,
  ) {
    const uid = profile[EQUIPPED_FIELDS[slot]];
    if (damage <= 0 || !uid) return;

    const item = await tx.gearItem.findUnique({ where: { uid } });
    if (!item || item.condition === null) return;

    const condition = Math.max(0, item.condition - damage);
    const isBroken = condition === 0;
    await tx.gearItem.update({ where: { uid }, data: { condition, isBroken } });
    if (isBroken) await this.unequip(tx, profile.id, slot);
  }

  private async breakEquipped(
    tx: Prisma.TransactionClient,
    profile: EquippedGear,
    slot: 'rod' | 'reel',
  ): Promise<boolean> {
    const uid = profile[EQUIPPED_FIELDS[slot]];
    if (!uid) return false;

    await tx.gearItem.update({
      where: { uid },
      data: { isBroken: true, condition: 0 },
    });
    await this.unequip(tx, profile.id, slot);
    return true;
  }

  /** The next hook of the same kind takes the place of the lost one. */
  private async loseHook(
    tx: Prisma.TransactionClient,
    { id: profileId, equippedHookUid: uid }: EquippedGear,
  ) {
    if (!uid) return;

    const lost = await tx.gearItem.findUnique({ where: { uid } });
    await tx.gearItem.delete({ where: { uid } });

    const next =
      lost &&
      (await tx.gearItem.findFirst({
        where: {
          profileId,
          itemType: 'hook',
          itemId: lost.itemId,
          uid: { not: uid },
        },
      }));

    await tx.playerProfile.update({
      where: { id: profileId },
      data: { equippedHookUid: next?.uid ?? null },
    });
  }

  private async loseLine(
    tx: Prisma.TransactionClient,
    { id: profileId, equippedLineUid: uid }: EquippedGear,
    lostMeters = 0,
  ) {
    if (!uid || lostMeters <= 0) return;

    const line = await tx.gearItem.findUnique({ where: { uid } });
    if (!line || line.meters === null) return;

    const meters = Math.max(0, line.meters - lostMeters);
    if (meters < MIN_LINE_METERS) {
      await tx.gearItem.delete({ where: { uid } });
      await this.unequip(tx, profileId, 'line');
    } else {
      await tx.gearItem.update({ where: { uid }, data: { meters } });
    }
  }

  private async addToLakeStatistic(
    tx: Prisma.TransactionClient,
    profileId: string,
    { lakeId, speciesId, weight }: VerifiedCatch,
  ) {
    const where = { profileId_lakeId: { profileId, lakeId } };
    const stat = await tx.lakeStatistic.findUnique({ where });

    const records = toNumbers(stat?.records);
    const minWeights = toNumbers(stat?.minWeights);
    const speciesCounts = toNumbers(stat?.speciesCounts);
    const speciesWeights = toNumbers(stat?.speciesWeights);

    records[speciesId] = Math.max(records[speciesId] ?? 0, weight);
    minWeights[speciesId] = Math.min(minWeights[speciesId] ?? weight, weight);
    speciesCounts[speciesId] = (speciesCounts[speciesId] ?? 0) + 1;
    speciesWeights[speciesId] = (speciesWeights[speciesId] ?? 0) + weight;

    const totals = {
      totalCaught: (stat?.totalCaught ?? 0) + 1,
      totalWeight: (stat?.totalWeight ?? 0) + weight,
      records,
      minWeights,
      speciesCounts,
      speciesWeights,
    };
    await tx.lakeStatistic.upsert({
      where,
      create: { profileId, lakeId, ...totals },
      update: totals,
    });
  }
}
