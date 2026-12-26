import { useQueryClient } from '@tanstack/react-query';

import type {
  IConsumeConsumablePayload,
  IDeleteGearPayload,
  IEquipPayload,
  IGearAction,
  IPlayerProfile,
  IRepairPayload,
} from '@/common/types';

import { store } from '@/store/store';
import {
  addPendingEquips,
  clearPendingEquips,
  requeuePendingEquips,
} from '@/store/slices/gameSlice';

import { InventoryService } from '../services/inventory.service';
import { isRejectedRequest } from '@/common/utils/http.util';

import { PLAYER_KEYS } from './player.queries';
import { useProfileMutation } from './profile.mutation';

const EQUIPPED_FIELDS = {
  rod: 'equippedRodUid',
  reel: 'equippedReelUid',
  line: 'equippedLineUid',
  hook: 'equippedHookUid',
} as const;

export const INVENTORY_KEYS = {
  all: ['inventory'] as const,
};

/**
 * Sends the gear changes queued while fishing.
 *
 * With `keepOnFailure` a batch that did not get through goes back to the front
 * of the queue, so the next flush retries it. One the server has rejected does
 * not: it would be rejected again, and every later change with it. Leaving the
 * lake passes false: the queue is dead by then (outside a lake changes go
 * straight to the server), and a stale batch would overwrite them later.
 */
export async function flushPendingEquips({
  keepOnFailure,
}: {
  keepOnFailure: boolean;
}): Promise<void> {
  const equips = store.getState().game.pendingEquips;
  if (equips.length === 0) return;

  store.dispatch(clearPendingEquips());
  try {
    await InventoryService.equip({ equips });
  } catch (error) {
    if (keepOnFailure && !isRejectedRequest(error)) {
      store.dispatch(requeuePendingEquips(equips));
    }
    throw error;
  }
}

type EquipPayload = (IGearAction | { equips: IGearAction[] }) & {
  buffer?: boolean;
};

export const useEquipMutation = () => {
  const queryClient = useQueryClient();

  return useProfileMutation<EquipPayload>({
    isAboutGear: true,
    mutationFn: async ({ buffer, ...data }) => {
      if (buffer) {
        return (
          queryClient.getQueryData<IPlayerProfile>(PLAYER_KEYS.profile()) ??
          null
        );
      }

      if (store.getState().game.currentLakeId) {
        const equips = 'equips' in data ? data.equips : [data];
        store.dispatch(addPendingEquips(equips));
        return null;
      }
      return InventoryService.equip(data as IEquipPayload);
    },
    predict: (profile, payload) => {
      const equips = 'equips' in payload ? payload.equips : [payload];

      for (const { targetType, targetId, uid } of equips) {
        if (targetType === 'bait') {
          if (targetId) profile.activeBait = targetId;
        } else if (targetType === 'groundbait') {
          if (targetId) profile.activeGroundbait = targetId;
        } else {
          profile[EQUIPPED_FIELDS[targetType]] = uid || null;
        }
      }
    },
  });
};

export const useRepairMutation = () =>
  useProfileMutation<IRepairPayload>({
    mutationFn: InventoryService.repair,
    predict: ({ gearItems }, { kitUid, targetUid }) => {
      const kit = gearItems.find(({ uid }) => uid === kitUid);
      const target = gearItems.find(({ uid }) => uid === targetUid);
      if (!kit || !target) return;

      const kitCondition = kit.condition ?? 100;
      const targetCondition = target.condition ?? 100;
      const repaired = Math.min(kitCondition, 100 - targetCondition);

      target.condition = targetCondition + repaired;
      target.isBroken = false;
      kit.condition = kitCondition - repaired;
    },
  });

export const useConsumeMutation = () =>
  useProfileMutation<IConsumeConsumablePayload>({
    mutationFn: InventoryService.consumeConsumable,
    predict: (profile, { itemId, itemType, quantity }) => {
      const item = profile.consumables.find(
        (c) => c.itemId === itemId && c.itemType === itemType,
      );
      if (!item) return;

      item.quantity -= quantity || 1;
      if (item.quantity <= 0) {
        profile.consumables = profile.consumables.filter((c) => c !== item);
      }
    },
  });

export const useDeleteMutation = () =>
  useProfileMutation<IDeleteGearPayload>({
    // The queue goes first: later it would name an item that is gone.
    mutationFn: async (payload) => {
      await flushPendingEquips({ keepOnFailure: true });
      return InventoryService.deleteGear(payload);
    },
    predict: (profile, { uid }) => {
      profile.gearItems = profile.gearItems.filter((g) => g.uid !== uid);
      for (const field of Object.values(EQUIPPED_FIELDS)) {
        if (profile[field] === uid) profile[field] = null;
      }
    },
  });
