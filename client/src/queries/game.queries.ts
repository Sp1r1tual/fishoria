import type {
  IBreakGearPayload,
  ICatchFishPayload,
  IPlayerProfile,
} from '@/common/types';

import { GameService } from '../services/game.service';

import { isLure } from '@/common/utils/bait.util';
import { calculateOptimisticLevel } from '@/common/utils/experience.util';

import { flushPendingEquips } from './inventory.queries';
import { useProfileMutation } from './profile.mutation';

/**
 * The server judges by the gear it knows: pending changes go to it first. A
 * failed flush stays queued for the next try.
 */
const withFreshGear =
  <TPayload>(send: (payload: TPayload) => Promise<IPlayerProfile>) =>
  async (payload: TPayload) => {
    await flushPendingEquips({ keepOnFailure: true }).catch((error) =>
      console.error('Failed to flush the gear:', error),
    );
    return send(payload);
  };

/** The fish has eaten it. A lure stays. */
const spendBait = (profile: IPlayerProfile, baitId?: string) => {
  if (!baitId || isLure(baitId)) return;
  const bait = profile.consumables.find(
    (c) => c.itemId === baitId && c.itemType === 'bait',
  );
  if (bait) bait.quantity = Math.max(0, bait.quantity - 1);
};

export const useCatchFishMutation = () =>
  useProfileMutation<ICatchFishPayload>({
    mutationFn: withFreshGear(GameService.catchFish),
    predict: (profile, fish) => {
      const { newLevel, newXp } = calculateOptimisticLevel(
        profile.level,
        profile.xp,
        fish.weight,
        fish.speciesId,
      );
      profile.level = newLevel;
      profile.xp = newXp;

      spendBait(profile, fish.baitUsed);
      profile.fishCatches.push({
        id: `temp_${Date.now()}`,
        speciesId: fish.speciesId,
        speciesName: fish.speciesName || fish.speciesId,
        lakeId: fish.lakeId,
        lakeName: fish.lakeName || fish.lakeId,
        weight: fish.weight,
        length: fish.length,
        baitUsed: fish.baitUsed,
        method: fish.method,
        isReleased: fish.isReleased ?? false,
        caughtAt: new Date().toISOString(),
      });
    },
  });

export const useBreakGearMutation = () =>
  useProfileMutation<IBreakGearPayload>({
    mutationFn: withFreshGear(GameService.breakGear),
    predict: (profile, { type, baitId }) => {
      spendBait(profile, baitId);

      if (type === 'hook') profile.equippedHookUid = null;
      if (type !== 'rod' && type !== 'reel') return;

      const field = type === 'rod' ? 'equippedRodUid' : 'equippedReelUid';
      const broken = profile.gearItems.find((g) => g.uid === profile[field]);
      if (broken) {
        broken.isBroken = true;
        broken.condition = 0;
      }
      profile[field] = null;
    },
  });
