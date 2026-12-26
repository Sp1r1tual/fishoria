import type { ILakeStatMetadata } from '@/common/types';

import { FISH_SPECIES, LAKES } from '@/common/configs/game';

import { getMedal, type MedalType } from './fish.utils';
import { parseStat } from './lake-stats.util';

export interface ITrophy {
  speciesId: string;
  /** The heaviest one; without it the fish was not caught here yet. */
  record?: number;
  smallest: number;
  count: number;
  totalWeight: number;
  /** Of the heaviest one, if it is worth a medal. */
  medal?: MedalType;
}

/** Everything that lives in the lake: the caught first, by their weight. */
export function getTrophies(
  lakeId: string,
  stats?: ILakeStatMetadata,
): ITrophy[] {
  const records = parseStat(stats?.records);
  const minWeights = parseStat(stats?.minWeights);
  const counts = parseStat(stats?.speciesCounts);
  const weights = parseStat(stats?.speciesWeights);

  const residents =
    LAKES.find(({ id }) => id === lakeId)?.fishSpawns.species ?? [];
  const ids = new Set([
    ...residents.map(({ speciesId }) => speciesId),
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
    })
    .sort((a, b) => (b.record ?? 0) - (a.record ?? 0));
}
