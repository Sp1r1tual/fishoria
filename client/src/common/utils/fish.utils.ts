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

/** From the lowest to the highest. A plain fish has none. */
export const MEDALS = ['bronze', 'silver', 'gold'] as const;
export type MedalType = (typeof MEDALS)[number];

/** The weight from which a fish of the species gets the medal. */
export const getMedalWeight = (speciesId: string, medal: MedalType): number =>
  (FISH_SPECIES[speciesId]?.weightRange.max ?? Infinity) *
  CATCH_RESULT.medals[medal];

export const getMedal = (
  speciesId: string,
  weight: number,
): MedalType | undefined =>
  MEDALS.findLast((medal) => weight >= getMedalWeight(speciesId, medal));

/** Grams matter only for the small ones. */
export const formatWeight = (weight: number): string =>
  weight.toFixed(weight < 1 ? 3 : 2);
