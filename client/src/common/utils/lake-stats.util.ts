import type { ILakeStatMetadata } from '@/common/types';

/** The server may send these fields as JSON text. */
export const parseStat = (
  value: string | Record<string, number> | null | undefined,
): Record<string, number> =>
  (typeof value === 'string' ? JSON.parse(value) : value) || {};

export interface ICatchTotals {
  count: number;
  weight: number;
  /** The heaviest fish of all, if anything was caught. */
  record?: { speciesId: string; weight: number };
}

/** The catch on all the lakes together. */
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
