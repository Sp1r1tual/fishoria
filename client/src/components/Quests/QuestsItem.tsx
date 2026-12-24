import { useTranslation } from 'react-i18next';

import type {
  IPlayerQuest,
  IQuestCondition,
} from '@/common/types/player.types';

import { Collapse } from '../UI/Collapse/Collapse';
import { ExpandButton } from '../UI/buttons/ExpandButton/ExpandButton';
import { SkeletonImage } from '../UI/skeletons/SkeletonImage/SkeletonImage';
import { WoodyButton } from '../UI/buttons/WoodyButton/WoodyButton';

import { useFormatNumber } from '@/hooks/ui/useFormatNumber';
import { useClaimQuestReward } from '@/queries/quest.queries';

import coinIcon from '@/assets/ui/coin.webp';
import { activateOnKey } from '@/common/utils/a11y.util';

import styles from './Quests.module.css';

export function QuestItem({
  pq,
  isExpanded = false,
  onToggle,
}: {
  pq: IPlayerQuest;
  isExpanded?: boolean;
  onToggle?: () => void;
}) {
  const { t } = useTranslation();
  const formatNumber = useFormatNumber();
  const claimMutation = useClaimQuestReward();

  const quest = pq.quest;
  const isClaimed = pq.isClaimed;
  const isCompleted = pq.isCompleted;

  const conditions = quest.conditions || [];
  const multipleConditions = conditions.length > 1;
  const completedConditionsCount = conditions.filter(
    (cond: IQuestCondition) => (pq.progress[cond.id] || 0) >= cond.target,
  ).length;
  const overallPercent =
    conditions.length > 0
      ? (completedConditionsCount / conditions.length) * 100
      : 0;

  // The server counts on after the goal is met: "14 / 10" is not shown.
  const getProgress = (cond: IQuestCondition) =>
    Math.min(pq.progress[cond.id] || 0, cond.target);

  return (
    <article
      className={`glass ${styles.quest_card} ${
        isCompleted && !isClaimed ? styles['quest_card--completed'] : ''
      }`}
    >
      <div className={styles.quest_card__header}>
        {quest.imageUrl && (
          <SkeletonImage
            src={quest.imageUrl}
            alt=""
            wrapperClassName={styles.quest_card__image}
          />
        )}
        <div className={styles.quest_card__info}>
          <h3 className={styles.quest_card__title}>{quest.title}</h3>
          <p className={styles.quest_card__desc}>{quest.description}</p>
        </div>
      </div>

      <div className={styles.quest_card__conditions}>
        {multipleConditions ? (
          <>
            <div
              className={`${styles.quest_condition} ${styles['quest_condition--toggle']}`}
              role="button"
              tabIndex={0}
              onKeyDown={activateOnKey}
              aria-expanded={isExpanded}
              onClick={onToggle}
            >
              <div className={styles.quest_condition__label}>
                <span>{t('quests.progress', 'Progress')}</span>
                <span className={styles.quest_condition__target}>
                  {completedConditionsCount} / {conditions.length}
                  <ExpandButton isExpanded={isExpanded} />
                </span>
              </div>
              <div className={styles.progress_bar}>
                <div
                  className={`${styles.progress_fill} ${
                    completedConditionsCount >= conditions.length
                      ? styles['progress_fill--completed']
                      : ''
                  }`}
                  style={{ width: `${overallPercent}%` }}
                />
              </div>
            </div>
            <Collapse
              isOpen={isExpanded}
              className={styles.quest_card__subconditions}
            >
              {conditions.map((cond: IQuestCondition) => {
                const current = getProgress(cond);
                const target = cond.target;
                const percent = (current / target) * 100;

                return (
                  <div key={cond.id} className={styles.quest_subcondition}>
                    <div className={styles.quest_condition__label}>
                      <span>{cond.label}</span>
                      <span className={styles.quest_condition__target}>
                        {current} / {target}
                      </span>
                    </div>
                    <div className={styles.progress_bar_sm}>
                      <div
                        className={`${styles.progress_fill_sm} ${
                          current >= target
                            ? styles['progress_fill--completed']
                            : ''
                        }`}
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </Collapse>
          </>
        ) : (
          conditions.map((cond: IQuestCondition) => {
            const current = getProgress(cond);
            const target = cond.target;
            const percent = (current / target) * 100;

            return (
              <div key={cond.id} className={styles.quest_condition}>
                <div className={styles.quest_condition__label}>
                  <span>{cond.label}</span>
                  <span className={styles.quest_condition__target}>
                    {current} / {target}
                  </span>
                </div>
                <div className={styles.progress_bar}>
                  <div
                    className={`${styles.progress_fill} ${
                      current >= target
                        ? styles['progress_fill--completed']
                        : ''
                    }`}
                    style={{ width: `${percent}%` }}
                  />
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className={styles.quest_card__footer}>
        <div className={styles.quest_card__rewards}>
          {quest.moneyReward > 0 && (
            <div className={`${styles.reward_item} ${styles.money}`}>
              <img src={coinIcon} alt="" className={styles.reward_icon} />
              <span>{formatNumber(quest.moneyReward)}</span>
            </div>
          )}
          {quest.xpReward > 0 && (
            <div className={`${styles.reward_item} ${styles.xp}`}>
              <span>+{formatNumber(quest.xpReward)} XP</span>
            </div>
          )}
        </div>

        {isClaimed ? (
          <div className={styles.claimed_badge}>
            <span>✓ {t('quests.claimed')}</span>
          </div>
        ) : (
          <WoodyButton
            variant="green"
            size="sm"
            disabled={!isCompleted || claimMutation.isPending}
            onClick={() => claimMutation.mutate(pq.id)}
            label={
              claimMutation.isPending
                ? t('common.processing')
                : isCompleted
                  ? t('quests.claim')
                  : t('quests.inProgress')
            }
          />
        )}
      </div>
    </article>
  );
}
