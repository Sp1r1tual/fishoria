import type { IFishCatchMetadata } from '@/common/types/player.types';

import { FISH_SPECIES } from '@/common/configs/game';
import { CATCH_RESULT, ECONOMY } from '@/common/configs/game/system.config';

import { formatDecimal } from './number.util';

/** What the market pays for a fish. The server counts by the same rule. */
export function getFishPrice(
  fish: Pick<IFishCatchMetadata, 'speciesId' | 'weight'>,
): number {
  const species = FISH_SPECIES[fish.speciesId as keyof typeof FISH_SPECIES];
  return Math.ceil(
    fish.weight * ECONOMY.baseFishPricePerKg * (species?.priceMultiplier || 1),
  );
}

export const MEDALS = ['bronze', 'silver', 'gold'] as const;
export type MedalType = (typeof MEDALS)[number];

export const getMedalWeight = (speciesId: string, medal: MedalType): number =>
  (FISH_SPECIES[speciesId]?.weightRange.max ?? Infinity) *
  CATCH_RESULT.medals[medal];

export const getMedal = (
  speciesId: string,
  weight: number,
): MedalType | undefined =>
  MEDALS.findLast((medal) => weight >= getMedalWeight(speciesId, medal));

export const formatWeight = (weight: number): string =>
  formatDecimal(weight, weight < 1 ? 3 : 2);
