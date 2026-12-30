import type {
  IPlayerQuest,
  IQuestCondition,
} from '@/common/types/player.types';

import { getLakeById } from '@/common/configs/game';

import { getLakeFish } from './lake.util';

/** Done, and the reward is not taken yet. */
export const isQuestReady = ({
  isCompleted,
  isClaimed,
}: Pick<IPlayerQuest, 'isCompleted' | 'isClaimed'>): boolean =>
  isCompleted && !isClaimed;

/** The fish of a lake go here as in the guide: the heaviest first. */
export const sortConditions = (
  conditions: IQuestCondition[],
): IQuestCondition[] => {
  const lake = getLakeById(conditions[0]?.lakeId);
  if (!lake) return conditions;
  const places = getLakeFish(lake).map(({ species }) => species.id);
  return [...conditions].sort(
    (a, b) => places.indexOf(a.value) - places.indexOf(b.value),
  );
};
