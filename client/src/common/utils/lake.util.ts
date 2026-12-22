import type { ILakeConfig, IPlayerProfile } from '../types';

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
