import { useTranslation } from 'react-i18next';

import type { IPlayerQuest } from '@/common/types/player.types';

import { Coins } from '../UI/Coins/Coins';
import { SkeletonImage } from '../UI/skeletons/SkeletonImage/SkeletonImage';
import { WoodyButton } from '../UI/buttons/WoodyButton/WoodyButton';
import { QuestProgress } from './QuestProgress';

import { useFormatNumber } from '@/hooks/ui/useFormatNumber';
import { useClaimQuestReward } from '@/queries/quest.queries';

import { hyphenate, hyphenateName } from '@/common/utils/hyphenate.util';
import { isQuestReady } from '@/common/utils/quest.util';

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
  const isReady = isQuestReady(pq);

  return (
    <li
      data-slides={isClaimed ? undefined : ''}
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
        <h3 className={styles.title}>{hyphenateName(quest.title)}</h3>
        <p className={styles.description}>{hyphenate(quest.description)}</p>
      </div>

      {!isClaimed && (
        <QuestProgress pq={pq} isExpanded={isExpanded} onToggle={onToggle} />
      )}

      <div className={styles.footer}>
        <div className={styles.rewards}>
          {quest.moneyReward > 0 && (
            <Coins className={styles.reward}>
              {formatNumber(quest.moneyReward)}
            </Coins>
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
