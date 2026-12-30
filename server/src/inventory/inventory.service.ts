import { Injectable, BadRequestException } from '@nestjs/common';
import type { PlayerProfile } from '@prisma/client';

import { InventoryEntity } from './entities/inventory.entity';
import { PlayerService } from '../player/player.service';
import { EQUIPPED_FIELDS } from '../player/constants/player.constants';
import { isLure } from '../common/utils/lure.util';
import { isBaitId, isGroundbaitId } from '../common/configs/prices.config';

const NO_GROUNDBAIT = 'none';

type GearTargetType = 'rod' | 'reel' | 'line' | 'hook';

interface IEquip {
  targetType: GearTargetType | 'bait' | 'groundbait';
  uid?: string | null;
  targetId?: string | null;
}

type EquippedStateType = Pick<
  PlayerProfile,
  'id' | 'activeBait' | 'equippedRodUid' | 'equippedHookUid'
>;

@Injectable()
export class InventoryService {
  constructor(
    private readonly inventoryEntity: InventoryEntity,
    private readonly playerService: PlayerService,
  ) {}

  private async getOwnProfile(userId: string) {
    const profile = await this.inventoryEntity.findProfile(userId);
    if (!profile) throw new BadRequestException('Profile not found');
    return profile;
  }

  async equipGear(userId: string, equips: IEquip[]) {
    const profile = await this.getOwnProfile(userId);

    const updateData: Record<string, string | null> = {};
    let newHookItemId: string | undefined;

    for (const { targetType, targetId, uid } of equips) {
      if (targetType === 'bait') {
        updateData.activeBait = await this.checkBait(
          profile.id,
          targetId || uid,
        );
      } else if (targetType === 'groundbait') {
        updateData.activeGroundbait = this.checkGroundbait(targetId || uid);
      } else {
        if (uid !== null && uid !== undefined) {
          const item = await this.findWholeItem(profile.id, uid, targetType);
          if (targetType === 'hook') newHookItemId = item.itemId;
        }
        updateData[EQUIPPED_FIELDS[targetType]] = uid || null;
      }
    }

    await this.checkPair(profile, updateData, newHookItemId);

    await this.inventoryEntity.updateProfile(profile.id, updateData);
    return this.playerService.getProfile(userId);
  }

  private async checkBait(
    profileId: string,
    baitId?: string | null,
  ): Promise<string> {
    // activeBait is NOT NULL: an empty value is a bad request, not a 500.
    if (!baitId) throw new BadRequestException('Bait is required');

    if (isLure(baitId)) {
      const lure = await this.inventoryEntity.findGearByItemId(
        profileId,
        baitId,
      );
      if (!lure) {
        throw new BadRequestException(`Lure not in inventory: ${baitId}`);
      }
    } else if (!isBaitId(baitId)) {
      throw new BadRequestException(`Unknown bait: ${baitId}`);
    }
    return baitId;
  }

  private checkGroundbait(id?: string | null): string {
    const groundbaitId = id || NO_GROUNDBAIT;
    if (groundbaitId !== NO_GROUNDBAIT && !isGroundbaitId(groundbaitId)) {
      throw new BadRequestException(`Unknown groundbait: ${groundbaitId}`);
    }
    return groundbaitId;
  }

  private async findWholeItem(
    profileId: string,
    uid: string,
    type: GearTargetType,
  ) {
    const item = await this.inventoryEntity.findGearItem(uid, profileId, type);
    if (!item) {
      throw new BadRequestException(`Item not found in inventory: ${uid}`);
    }
    if (item.isBroken) {
      throw new BadRequestException(`Cannot equip broken item: ${uid}`);
    }
    return item;
  }

  private async findItemId(
    profileId: string,
    uid: string | null,
    type: GearTargetType,
  ): Promise<string | undefined> {
    if (!uid) return undefined;
    const item = await this.inventoryEntity.findGearItem(uid, profileId, type);
    return item?.itemId;
  }

  /**
   * A leftover mismatch is a normal state: the last lure may have been lost
   * together with the line. Only a request that touches the bait or the hook
   * has to end up with a matching pair, or the player could not even put on a
   * new line. Casting with a mismatch is blocked on its own.
   */
  private async checkPair(
    profile: EquippedStateType,
    updateData: Record<string, string | null>,
    newHookItemId?: string,
  ): Promise<void> {
    const changesBait = updateData.activeBait !== undefined;
    const baitId = updateData.activeBait ?? profile.activeBait;
    const isLureBait = isLure(baitId);

    // With a new rod in the same request the bait was picked for the old one:
    // a player without lures has nothing else to go with a spinning rod.
    if (changesBait && updateData.equippedRodUid === undefined) {
      const rodItemId = await this.findItemId(
        profile.id,
        profile.equippedRodUid,
        'rod',
      );
      if (rodItemId && rodItemId.includes('spinning') !== isLureBait) {
        throw new BadRequestException(
          isLureBait
            ? 'Classic rod cannot use lures'
            : 'Spinning rod can only use lures',
        );
      }
    }

    if (isLureBait && (changesBait || updateData.equippedHookUid)) {
      const hookItemId =
        newHookItemId ??
        (await this.findItemId(profile.id, profile.equippedHookUid, 'hook'));
      if (hookItemId !== baitId) {
        throw new BadRequestException(
          'Selection must match equipped lure hook',
        );
      }
    }
  }

  async repairGear(
    userId: string,
    kitUid: string,
    targetUid: string,
    targetType: 'rod' | 'reel',
  ) {
    const profile = await this.getOwnProfile(userId);

    const kit = await this.inventoryEntity.findGearItem(
      kitUid,
      profile.id,
      'repair_kit',
    );

    if (!kit || (kit.condition ?? 100) <= 0)
      throw new BadRequestException('Invalid repair kit');

    const targetItem = await this.inventoryEntity.findGearItem(
      targetUid,
      profile.id,
      targetType,
    );

    if (
      !targetItem ||
      targetItem.condition === null ||
      targetItem.condition >= 100
    )
      throw new BadRequestException('Invalid target item or fully repaired');

    await this.inventoryEntity.executeRepairTx(targetUid, kitUid, profile.id);
    return this.playerService.getProfile(userId);
  }

  async deleteGear(userId: string, uid: string) {
    const profile = await this.getOwnProfile(userId);

    const item = await this.inventoryEntity.findGearItem(uid, profile.id);
    if (!item) throw new BadRequestException('Item not found in inventory');

    const updateData: Record<string, string | null> = {};
    for (const field of Object.values(EQUIPPED_FIELDS)) {
      if (profile[field] === uid) updateData[field] = null;
    }

    await this.inventoryEntity.executeDeleteGearTx(uid, profile.id, updateData);
    return this.playerService.getProfile(userId);
  }

  async consumeConsumable(
    userId: string,
    itemId: string,
    itemType: 'bait' | 'groundbait',
    quantity: number = 1,
  ) {
    const profile = await this.getOwnProfile(userId);

    const item = await this.inventoryEntity.findConsumableItem(
      profile.id,
      itemId,
      itemType,
    );

    if (!item || item.quantity < quantity) {
      throw new BadRequestException('Not enough consumable items');
    }

    await this.inventoryEntity.executeConsumeTx(item.id, quantity, profile.id);
    return this.playerService.getProfile(userId);
  }
}
