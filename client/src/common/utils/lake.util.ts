import type { IFishSpeciesConfig, ILakeConfig, IPlayerProfile } from '../types';

import { FISH_SPECIES, LAKES } from '../configs/game';

/**
 * A lake opens at its level and stays open to those who fished there before
 * the level was raised. The server checks catches by the same rule.
 */
export const isLakeUnlocked = (
  player: Pick<IPlayerProfile, 'level' | 'lakeStats'>,
  lake: Pick<ILakeConfig, 'id' | 'unlockLevel'>,
): boolean =>
  player.level >= lake.unlockLevel ||
  (player.lakeStats ?? []).some((stat) => stat.lakeId === lake.id);

interface ILakeFish {
  species: IFishSpeciesConfig;
  /** What it grows up to in this very lake. */
  maxWeight: number;
}

/** The one that can grow the heaviest comes first. */
export const getLakeFish = ({ fishSpawns }: ILakeConfig): ILakeFish[] =>
  (fishSpawns.species ?? [])
    .map(({ speciesId, maxWeight }) => {
      const species = FISH_SPECIES[speciesId];
      return { species, maxWeight: maxWeight ?? species.weightRange.max };
    })
    .sort((a, b) => b.maxWeight - a.maxWeight);

/** Every fish of the game as a player meets them: lake after lake. */
export const getAllFish = (): IFishSpeciesConfig[] => [
  ...new Set([
    ...LAKES.flatMap(getLakeFish).map(({ species }) => species),
    ...Object.values(FISH_SPECIES),
  ]),
];
