import type { TFunction } from 'i18next';

import type { IPlayerProfile } from '../types';

export const isLure = (id: string) => id.startsWith('lure_');

export function getBaitName(t: TFunction, id: string): string {
  return isLure(id) ? t(`gear_items.${id}.name`) : t(`baits.${id}.name`);
}

export function countBaits(consumables: IPlayerProfile['consumables'] = []) {
  const count = (type: string): Record<string, number> =>
    Object.fromEntries(
      consumables
        .filter(({ itemType }) => itemType === type)
        .map(({ itemId, quantity }) => [itemId, quantity]),
    );
  return { baitCounts: count('bait'), groundbaitCounts: count('groundbait') };
}
