import type { IFishCatchMetadata } from '@/common/types/player.types';

import { FISH_SPECIES } from '@/common/configs/game';
import { CATCH_RESULT, ECONOMY } from '@/common/configs/game/system.config';

/** What the market pays for a fish. The server counts by the same rule. */
export function getFishPrice(
  fish: Pick<IFishCatchMetadata, 'speciesId' | 'weight'>,
): number {
  const species = FISH_SPECIES[fish.speciesId as keyof typeof FISH_SPECIES];
  return Math.ceil(
    fish.weight * ECONOMY.baseFishPricePerKg * (species?.priceMultiplier || 1),
  );
}

export function getFishQuality(weight: number, maxWeight: number) {
  const isTrophy = weight >= maxWeight * CATCH_RESULT.qualityThresholds.trophy;
  const isGood = weight >= maxWeight * CATCH_RESULT.qualityThresholds.good;

  return {
    isTrophy,
    isGood,
    isNormal: !isGood && !isTrophy,
  };
}

export function getFishQualityLabel(
  weight: number,
  maxWeight: number,
): 'trophy' | 'good' | 'small' {
  const { isTrophy, isGood } = getFishQuality(weight, maxWeight);
  if (isTrophy) return 'trophy';
  if (isGood) return 'good';
  return 'small';
}
