import { Injectable, BadRequestException } from '@nestjs/common';

import { ShopEntity } from './entities/shop.entity';
import { getItemPrice, getShopItemType } from '../common/configs/prices.config';
import type { BuyDto } from './dto/shop.dto';
import { PlayerService } from '../player/player.service';

/** How many unbroken copies of a free starter item a player may hold. */
const FREE_ITEM_MAX_OWNED = 1;

@Injectable()
export class ShopService {
  constructor(
    private readonly shopEntity: ShopEntity,
    private readonly playerService: PlayerService,
  ) {}

  async buy(userId: string, body: BuyDto) {
    const profile = await this.shopEntity.findProfile(userId);
    if (!profile) throw new BadRequestException('Profile not found');

    // itemType must be the one the item is sold as: otherwise a bait could be
    // stored as gear, a rod as a consumable, and so on.
    const itemType = getShopItemType(body.itemId);
    if (!itemType || itemType !== body.itemType) {
      throw new BadRequestException('shop.errors.unknownItem');
    }

    const isConsumable = itemType === 'bait' || itemType === 'groundbait';
    const qty = body.quantity || 1;

    if (!isConsumable && qty !== 1) {
      throw new BadRequestException('shop.errors.invalidQuantity');
    }

    const unitPrice = getItemPrice(body.itemId);
    const price = unitPrice * qty;

    if (profile.money < price)
      throw new BadRequestException('Not enough money');

    if (isConsumable) {
      await this.shopEntity.executeBuyConsumableTx(
        profile.id,
        price,
        body.itemId,
        itemType,
        qty,
      );
    } else {
      await this.shopEntity.executeBuyGearTx(
        profile.id,
        price,
        body.itemId,
        itemType,
        qty,
        unitPrice === 0 ? FREE_ITEM_MAX_OWNED : undefined,
      );
    }

    return this.playerService.getProfile(userId);
  }

  async sellAllFish(userId: string) {
    const profile = await this.shopEntity.findProfile(userId);
    if (!profile) throw new BadRequestException('Profile not found');

    await this.shopEntity.executeSellAllFishTx(profile.id);
    return this.playerService.getProfile(userId);
  }
}
