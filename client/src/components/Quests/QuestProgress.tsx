import { useTranslation } from 'react-i18next';

import type {
  IPlayerQuest,
  IQuestCondition,
} from '@/common/types/player.types';

import { ExpandButton } from '../UI/buttons/ExpandButton/ExpandButton';
import { ProgressBar } from '../UI/ProgressBar/ProgressBar';

import { activateOnKey } from '@/common/utils/a11y.util';
import { hyphenate } from '@/common/utils/hyphenate.util';
import { sortConditions } from '@/common/utils/quest.util';

import styles from './Quests.module.css';

interface IQuestProgressProps {
  pq: IPlayerQuest;
  isExpanded: boolean;
  onToggle?: () => void;
}

export function QuestProgress({
  pq,
  isExpanded,
  onToggle,
}: IQuestProgressProps) {
  const { t } = useTranslation();

  const conditions = pq.quest.conditions || [];
  const hasDetails = conditions.length > 1;

  const getProgress = (cond: IQuestCondition) =>
    Math.min(pq.progress[cond.id] || 0, cond.target);
  const checkDone = (cond: IQuestCondition) => getProgress(cond) >= cond.target;

  const value = hasDetails
    ? conditions.filter(checkDone).length
    : conditions.reduce((sum, cond) => sum + getProgress(cond), 0);
  const max = hasDetails ? conditions.length : (conditions[0]?.target ?? 0);

  const counter = (
    <>
      <span className={styles.counter}>
        {t('quests.progress')}
        <strong>
          {value} / {max}
        </strong>
        {hasDetails && <ExpandButton isExpanded={isExpanded} />}
      </span>
      <ProgressBar
        value={value}
        max={max}
        color="green"
        className={styles.bar}
      />
    </>
  );

  if (!hasDetails) return <div className={styles.progress}>{counter}</div>;

  // What is left comes first.
  const sorted = [...sortConditions(conditions)].sort(
    (a, b) => Number(checkDone(a)) - Number(checkDone(b)),
  );

  return (
    <div className={styles.progress}>
      <div
        className={styles.toggle}
        role="button"
        tabIndex={0}
        onKeyDown={activateOnKey}
        aria-expanded={isExpanded}
        onClick={onToggle}
      >
        {counter}
      </div>

      {isExpanded && (
        <ul className={`${styles.details} fade-in`}>
          {sorted.map((cond) => {
            const isDone = checkDone(cond);

            return (
              <li key={cond.id} className={isDone ? styles.crossed : ''}>
                <span className={styles.tick} aria-hidden>
                  {isDone && '✓'}
                </span>
                <span>{hyphenate(cond.label)}</span>
                {cond.target > 1 && (
                  <strong>
                    {getProgress(cond)} / {cond.target}
                  </strong>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
