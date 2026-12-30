import type { ILakeConfig, ILakeStatMetadata } from '@/common/types';

import { FISH_SPECIES } from '@/common/configs/game';

import { getMedal, type MedalType } from './fish.utils';
import { parseStat } from './lake-stats.util';
import { getLakeFish } from './lake.util';

export interface ITrophy {
  speciesId: string;
  record?: number;
  smallest: number;
  count: number;
  totalWeight: number;
  medal?: MedalType;
}

/** The places on the wall are for good: a new record does not move them. */
export function getTrophies(
  lake: ILakeConfig,
  stats?: ILakeStatMetadata,
): ITrophy[] {
  const records = parseStat(stats?.records);
  const minWeights = parseStat(stats?.minWeights);
  const counts = parseStat(stats?.speciesCounts);
  const weights = parseStat(stats?.speciesWeights);

  const ids = new Set([
    ...getLakeFish(lake).map(({ species }) => species.id),
    ...Object.keys(records),
  ]);

  return [...ids]
    .filter((id) => FISH_SPECIES[id])
    .map((speciesId) => {
      const record = records[speciesId];
      return {
        speciesId,
        record,
        smallest: minWeights[speciesId] ?? record ?? 0,
        count: counts[speciesId] ?? (record ? 1 : 0),
        totalWeight: weights[speciesId] ?? record ?? 0,
        medal: record ? getMedal(speciesId, record) : undefined,
      };
    });
}
