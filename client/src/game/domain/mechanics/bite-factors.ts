import type {
  IFishSpeciesConfig,
  IGroundbaitConfig,
  LureTypeType,
} from '@/common/types';

import { SHOP_HOOKS } from '@/common/configs/game';

const LURE_TYPES = new Map<string, LureTypeType | undefined>(
  SHOP_HOOKS.map((hook) => [hook.id, hook.lureType]),
);

/**
 * How well a lure works on the species; 0 for fish that ignore lures.
 * `lureId` is the shop id: heavy versions count as the lure they are made from.
 */
export function getLureMultiplier(
  species: IFishSpeciesConfig,
  lureId: string,
): number {
  if (!species.isPredator) return 0;

  const lureType = LURE_TYPES.get(lureId);
  return (lureType && species.lureMultipliers?.[lureType]) ?? 1;
}

/** A thrown mix works on the fish that name it as their favourite. */
export function getGroundbaitMultiplier(
  species: IFishSpeciesConfig,
  groundbait: IGroundbaitConfig | null,
): number {
  return groundbait && species.preferredGroundbait === groundbait.id
    ? groundbait.biteMultiplier
    : 1;
}
