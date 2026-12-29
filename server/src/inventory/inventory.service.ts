import { Injectable, BadRequestException } from '@nestjs/common';

import { InventoryEntity } from './entities/inventory.entity';
import { PlayerService } from '../player/player.service';
import { EQUIPPED_FIELDS } from '../player/constants/player.constants';
import { isLure } from '../common/utils/lure.util';
import { isBaitId, isGroundbaitId } from '../common/configs/prices.config';

const NO_GROUNDBAIT = 'none';

type InventoryTargetType =
  'rod' | 'reel' | 'line' | 'hook' | 'bait' | 'groundbait';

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

  async equipGear(
    userId: string,
    equips: {
      targetType: InventoryTargetType;
      uid?: string | null;
      targetId?: string | null;
    }[],
  ) {
    const profile = await this.getOwnProfile(userId);

    const updateData: Record<string, string | null> = {};
    const equippedItems: Record<
      string,
      { itemId: string; isBroken?: boolean }
    > = {};

    for (const action of equips) {
      if (action.targetType === 'bait') {
        // activeBait is NOT NULL: an empty value is a bad request, not a 500.
        const baitId = action.targetId || action.uid;
        if (!baitId) {
          throw new BadRequestException('Bait is required');
        }

        if (isLure(baitId)) {
          const lure = await this.inventoryEntity.findGearByItemId(
            profile.id,
            baitId,
          );
          if (!lure) {
            throw new BadRequestException(`Lure not in inventory: ${baitId}`);
          }
        } else if (!isBaitId(baitId)) {
          throw new BadRequestException(`Unknown bait: ${baitId}`);
        }

        updateData.activeBait = baitId;
        continue;
      }

      if (action.targetType === 'groundbait') {
        const groundbaitId = action.targetId || action.uid || NO_GROUNDBAIT;
        if (groundbaitId !== NO_GROUNDBAIT && !isGroundbaitId(groundbaitId)) {
          throw new BadRequestException(`Unknown groundbait: ${groundbaitId}`);
        }

        updateData.activeGroundbait = groundbaitId;
        continue;
      }

      if (action.uid !== null && action.uid !== undefined) {
        const item = await this.inventoryEntity.findGearItem(
          action.uid,
          profile.id,
          action.targetType,
        );

        if (!item)
          throw new BadRequestException(
            `Item not found in inventory: ${action.uid}`,
          );

        if (item.isBroken) {
          throw new BadRequestException(
            `Cannot equip broken item: ${action.uid}`,
          );
        }

        equippedItems[action.targetType] = item;
      }

      updateData[EQUIPPED_FIELDS[action.targetType]] = action.uid || null;
    }

    let rodItemId: string | undefined = equippedItems.rod?.itemId;
    if (
      !rodItemId &&
      profile.equippedRodUid &&
      updateData.equippedRodUid !== null
    ) {
      const item = await this.inventoryEntity.findGearItem(
        profile.equippedRodUid,
        profile.id,
        'rod',
      );
      rodItemId = item?.itemId;
    }

    const finalBaitId = updateData.activeBait ?? profile.activeBait;
    const isSpinningRod = !!rodItemId?.includes('spinning');
    const isLureBait = isLure(finalBaitId);

    // A leftover mismatch is a normal state: the last lure may have been lost
    // together with the line. Only a request that touches the bait or the hook
    // has to end up with a matching pair, or the player could not even put on
    // a new line. Casting with a mismatch is blocked on its own.
    const changesBait = updateData.activeBait !== undefined;

    // With a new rod in the same request the bait was picked for the old one:
    // a player without lures has nothing else to go with a spinning rod.
    if (rodItemId && changesBait && !updateData.equippedRodUid) {
      if (isSpinningRod && !isLureBait) {
        throw new BadRequestException('Spinning rod can only use lures');
      }
      if (!isSpinningRod && isLureBait) {
        throw new BadRequestException('Classic rod cannot use lures');
      }
    }

    if (isLureBait && (changesBait || updateData.equippedHookUid)) {
      const hookUid = updateData.equippedHookUid || profile.equippedHookUid;
      const hookItem = hookUid
        ? await this.inventoryEntity.findGearItem(hookUid, profile.id, 'hook')
        : null;
      const hookItemId = equippedItems.hook?.itemId || hookItem?.itemId;

      if (hookItemId !== finalBaitId) {
        throw new BadRequestException(
          'Selection must match equipped lure hook',
        );
      }
    }

    await this.inventoryEntity.updateProfile(profile.id, updateData);
    return this.playerService.getProfile(userId);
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
