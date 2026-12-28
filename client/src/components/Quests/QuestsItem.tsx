import { useTranslation } from 'react-i18next';

import type {
  IPlayerQuest,
  IQuestCondition,
} from '@/common/types/player.types';

import { Collapse } from '../UI/Collapse/Collapse';
import { ProgressBar } from '../UI/ProgressBar/ProgressBar';
import { ExpandButton } from '../UI/buttons/ExpandButton/ExpandButton';
import { SkeletonImage } from '../UI/skeletons/SkeletonImage/SkeletonImage';
import { WoodyButton } from '../UI/buttons/WoodyButton/WoodyButton';

import { useFormatNumber } from '@/hooks/ui/useFormatNumber';
import { useClaimQuestReward } from '@/queries/quest.queries';

import { activateOnKey } from '@/common/utils/a11y.util';

import coinIcon from '@/assets/ui/coin.webp';
import questsIcon from '@/assets/ui/quests.webp';

import styles from './Quests.module.css';

interface IQuestItemProps {
  pq: IPlayerQuest;
  isExpanded?: boolean;
  onToggle?: () => void;
}

export function QuestItem({
  pq,
  isExpanded = false,
  onToggle,
}: IQuestItemProps) {
  const { t } = useTranslation();
  const formatNumber = useFormatNumber();
  const claimMutation = useClaimQuestReward();

  const { quest, isClaimed } = pq;
  const isReady = pq.isCompleted && !isClaimed;
  const conditions = quest.conditions || [];
  const hasDetails = conditions.length > 1;

  const getProgress = (cond: IQuestCondition) =>
    Math.min(pq.progress[cond.id] || 0, cond.target);

  const checkDone = (cond: IQuestCondition) => getProgress(cond) >= cond.target;

  // What is left comes first.
  const sorted = [...conditions].sort(
    (a, b) => Number(checkDone(a)) - Number(checkDone(b)),
  );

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

  return (
    <li
      className={`${styles.sheet} ${isReady ? styles.sheet_ready : ''} ${isClaimed ? styles.sheet_claimed : ''}`}
    >
      <SkeletonImage
        src={quest.imageUrl ?? questsIcon}
        fallbackSrc={questsIcon}
        alt=""
        wrapperClassName={styles.picture}
      />
      {isReady && <span className={styles.stamp}>{t('quests.completed')}</span>}

      <div className={styles.info}>
        <h3 className={styles.title}>{quest.title}</h3>
        <p className={styles.description}>{quest.description}</p>
      </div>

      {!isClaimed && (
        <div className={styles.progress}>
          {hasDetails ? (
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
          ) : (
            counter
          )}

          {hasDetails && (
            <Collapse isOpen={isExpanded}>
              <ul className={styles.details}>
                {sorted.map((cond) => {
                  const isDone = checkDone(cond);

                  return (
                    <li key={cond.id} className={isDone ? styles.crossed : ''}>
                      <span className={styles.tick} aria-hidden>
                        {isDone && '✓'}
                      </span>
                      <span>{cond.label}</span>
                      {cond.target > 1 && (
                        <strong>
                          {getProgress(cond)} / {cond.target}
                        </strong>
                      )}
                    </li>
                  );
                })}
              </ul>
            </Collapse>
          )}
        </div>
      )}

      <div className={styles.footer}>
        <div className={styles.rewards}>
          {quest.moneyReward > 0 && (
            <span className={`${styles.reward} ${styles.money}`}>
              <img src={coinIcon} alt="" />
              {formatNumber(quest.moneyReward)}
            </span>
          )}
          {quest.xpReward > 0 && (
            <span className={`${styles.reward} ${styles.xp}`}>
              +{formatNumber(quest.xpReward)} XP
            </span>
          )}
        </div>

        {isReady && (
          <WoodyButton
            variant="green"
            isShining
            className={styles.claim}
            disabled={claimMutation.isPending}
            onClick={() => claimMutation.mutate(pq.id)}
            label={
              claimMutation.isPending
                ? t('common.processing')
                : t('quests.claim')
            }
          />
        )}
      </div>
    </li>
  );
}
