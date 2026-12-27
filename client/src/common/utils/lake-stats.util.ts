import type { ILakeStatMetadata, IPlayerProfile } from '@/common/types';

import { FISH_SPECIES } from '@/common/configs/game';

/** The server may send these fields as JSON text. */
export const parseStat = (
  value: string | Record<string, number> | null | undefined,
): Record<string, number> =>
  (typeof value === 'string' ? JSON.parse(value) : value) || {};

/**
 * Trash does not count. The list of catches knows of a new fish at once, the
 * statistics only after the answer of the server.
 */
export const hasCaughtFish = ({
  lakeStats,
  fishCatches,
}: Pick<IPlayerProfile, 'lakeStats' | 'fishCatches'>): boolean =>
  lakeStats.some(({ totalCaught }) => totalCaught > 0) ||
  fishCatches.some(({ speciesId }) => speciesId in FISH_SPECIES);

export interface ICatchTotals {
  count: number;
  weight: number;
  record?: { speciesId: string; weight: number };
}

export function getCatchTotals(stats: ILakeStatMetadata[]): ICatchTotals {
  const totals: ICatchTotals = { count: 0, weight: 0 };

  for (const lake of stats) {
    totals.count += lake.totalCaught;
    totals.weight += lake.totalWeight;
    for (const [speciesId, weight] of Object.entries(parseStat(lake.records))) {
      if (weight > (totals.record?.weight ?? 0)) {
        totals.record = { speciesId, weight };
      }
    }
  }

  return totals;
}
