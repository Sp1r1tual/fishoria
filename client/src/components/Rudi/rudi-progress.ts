import { useSyncExternalStore } from 'react';

import type { IPlayerProfile } from '@/common/types';

import { usePlayerQuery } from '@/queries/player.queries';

import { hasCaughtFish } from '@/common/utils/lake-stats.util';

/** What is taught after the first fish. */
export type SkillType = 'sell' | 'buy' | 'gear';

export interface IRudiProgress {
  isOver: boolean;
  done: SkillType[];
}

/** Of the player, not of the browser: two may share one. */
const getKey = (playerId: string) => `fishoria_rudi_${playerId}`;

const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const parse = (saved: string | null): IRudiProgress | null =>
  saved ? (JSON.parse(saved) as IRudiProgress) : null;

export const readProgress = (playerId: string) =>
  parse(localStorage.getItem(getKey(playerId)));

export const saveProgress = (playerId: string, progress: IRudiProgress) => {
  localStorage.setItem(getKey(playerId), JSON.stringify(progress));
  listeners.forEach((listener) => listener());
};

export type LessonType = 'fish' | SkillType | 'bye';

type PupilType = Pick<IPlayerProfile, 'lakeStats' | 'fishCatches'>;

export const hasFishToSell = ({ fishCatches }: PupilType) =>
  fishCatches.some(({ isReleased }) => !isReleased);

/** What Rudi teaches now, if the player still needs him. */
export const getLesson = (
  player: PupilType,
  progress: IRudiProgress | null,
): LessonType | null => {
  if (progress?.isOver) return null;
  if (!hasCaughtFish(player)) return 'fish';
  // He did not meet those who had fished before he came to the game.
  if (!progress) return null;

  const isDone = (skill: SkillType) => progress.done.includes(skill);
  if (!isDone('sell') && hasFishToSell(player)) return 'sell';
  if (!isDone('buy')) return 'buy';
  return isDone('gear') ? 'bye' : 'gear';
};

export const useRudiProgress = () => {
  const { data: player } = usePlayerQuery();
  const playerId = player?.id;

  const saved = useSyncExternalStore(subscribe, () =>
    playerId ? localStorage.getItem(getKey(playerId)) : null,
  );
  const progress = parse(saved);

  const save = (next: IRudiProgress) => {
    if (playerId) saveProgress(playerId, next);
  };

  return {
    player,
    progress,
    lesson: player ? getLesson(player, progress) : null,
    start: () => save({ isOver: false, done: [] }),
    learn: (skill: SkillType) =>
      save({
        isOver: progress?.isOver ?? false,
        done: [...new Set([...(progress?.done ?? []), skill])],
      }),
    stop: () => save({ isOver: true, done: progress?.done ?? [] }),
  };
};
