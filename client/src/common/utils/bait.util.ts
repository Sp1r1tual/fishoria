import type { TFunction } from 'i18next';

/** A lure is a bait and a hook in one. */
export const isLure = (id: string) => id.startsWith('lure_');

/** Lures are named among the gear. */
export function getBaitName(t: TFunction, id: string): string {
  return isLure(id) ? t(`gear_items.${id}.name`) : t(`baits.${id}.name`);
}
