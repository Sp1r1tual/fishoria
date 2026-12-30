import type { IBuyItemPayload, GearTypeType } from '@/common/types';

import { ShopService } from '../services/shop.service';
import { getFishPrice } from '@/common/utils/fish.utils';
import { findGoods } from '@/common/utils/gear.util';

import { useProfileMutation } from './profile.mutation';

const ITEMS_WITH_CONDITION = ['rod', 'reel', 'repair_kit'];
const NEW_LINE_METERS = 300;

export const useBuyMutation = () =>
  useProfileMutation<IBuyItemPayload>({
    mutationFn: ShopService.buy,
    predict: (profile, { itemId, itemType, quantity }) => {
      const count = quantity || 1;
      profile.money -= (findGoods(itemType, itemId)?.price ?? 0) * count;

      if (itemType === 'bait' || itemType === 'groundbait') {
        const owned = profile.consumables.find(
          (c) => c.itemId === itemId && c.itemType === itemType,
        );
        if (owned) owned.quantity += count;
        else profile.consumables.push({ itemId, itemType, quantity: count });
        return;
      }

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
