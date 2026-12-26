import type { TFunction } from 'i18next';

import type { IPlayerProfile } from '../types';

/** A lure is a bait and a hook in one. */
export const isLure = (id: string) => id.startsWith('lure_');

/** Lures are named among the gear. */
export function getBaitName(t: TFunction, id: string): string {
  return isLure(id) ? t(`gear_items.${id}.name`) : t(`baits.${id}.name`);
}

/** How many of every bait and groundbait the player has, by their ids. */
export function countBaits(consumables: IPlayerProfile['consumables'] = []) {
  const count = (type: string): Record<string, number> =>
    Object.fromEntries(
      consumables
        .filter(({ itemType }) => itemType === type)
        .map(({ itemId, quantity }) => [itemId, quantity]),
    );
  return { baitCounts: count('bait'), groundbaitCounts: count('groundbait') };
}
