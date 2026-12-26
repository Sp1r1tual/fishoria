import type { IBuyItemPayload, GearTypeType } from '@/common/types';

import { ShopService } from '../services/shop.service';
import {
  BAITS,
  GROUNDBAITS,
  SHOP_RODS,
  SHOP_REELS,
  SHOP_LINES,
  SHOP_HOOKS,
  SHOP_GADGETS,
} from '@/common/configs/game';
import { getFishPrice } from '@/common/utils/fish.utils';

import { useProfileMutation } from './profile.mutation';

const getItemPrice = (itemId: string, itemType: string): number => {
  switch (itemType) {
    case 'bait':
      return (BAITS as Record<string, { price: number }>)[itemId]?.price ?? 0;
    case 'groundbait':
      return (
        (GROUNDBAITS as Record<string, { price: number }>)[itemId]?.price ?? 0
      );
    case 'rod':
      return SHOP_RODS.find((r) => r.id === itemId)?.price ?? 0;
    case 'reel':
      return SHOP_REELS.find((r) => r.id === itemId)?.price ?? 0;
    case 'line':
      return SHOP_LINES.find((l) => l.id === itemId)?.price ?? 0;
    case 'hook':
      return SHOP_HOOKS.find((h) => h.id === itemId)?.price ?? 0;
    case 'gadget':
    case 'repair_kit':
      return SHOP_GADGETS.find((g) => g.id === itemId)?.price ?? 0;
    default:
      return 0;
  }
};

const ITEMS_WITH_CONDITION = ['rod', 'reel', 'repair_kit'];
const NEW_LINE_METERS = 300;

export const useBuyMutation = () =>
  useProfileMutation<IBuyItemPayload>({
    mutationFn: ShopService.buy,
    predict: (profile, { itemId, itemType, quantity }) => {
      const count = quantity || 1;
      profile.money -= getItemPrice(itemId, itemType) * count;

      if (itemType === 'bait' || itemType === 'groundbait') {
        const owned = profile.consumables.find(
          (c) => c.itemId === itemId && c.itemType === itemType,
        );
        if (owned) owned.quantity += count;
        else profile.consumables.push({ itemId, itemType, quantity: count });
        return;
      }

      // Not a gear item: the server keeps it as a flag on the profile.
      if (itemId === 'echo_sounder') {
        profile.hasEchoSounder = true;
        return;
      }

      for (let i = 0; i < count; i++) {
        const uid = `__optimistic_${Date.now()}_${i}`;
        profile.gearItems.push({
          uid,
          id: uid,
          itemId,
          itemType: itemType as GearTypeType,
          condition: ITEMS_WITH_CONDITION.includes(itemType) ? 100 : undefined,
          meters: itemType === 'line' ? NEW_LINE_METERS : undefined,
          isBroken: false,
        });
      }
    },
  });

export const useSellMutation = () =>
  useProfileMutation<void>({
    mutationFn: ShopService.sell,
    predict: (profile) => {
      for (const fish of profile.fishCatches) {
        if (!fish.isReleased) profile.money += getFishPrice(fish);
      }
      profile.fishCatches = profile.fishCatches.filter((f) => f.isReleased);
    },
  });
