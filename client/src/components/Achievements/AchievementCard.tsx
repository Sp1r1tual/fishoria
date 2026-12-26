import { useTranslation } from 'react-i18next';

import { formatDate } from '@/common/utils/date.util';

import { BrassPlate, CarvedPanel, WallLamp } from '../UI/Cabin/Cabin';
import { LockIcon } from '../UI/icons/LockIcon';
import { SkeletonImage } from '../UI/skeletons/SkeletonImage/SkeletonImage';

import frameImg from '@/assets/trophies/frame.webp';
import achievementsIcon from '@/assets/ui/achievements.webp';

import styles from './Achievements.module.css';

export interface IAchievement {
  id: string;
  title: string;
  description: string;
  imageUrl: string | null;
  order: number;
}

interface IAchievementCardProps {
  achievement: IAchievement;
  isEarned: boolean;
  earnedAt?: string;
}

/** A picture under its own lamp, which is lit when the player has earned it. */
export function AchievementCard({
  achievement: { title, description, imageUrl },
  isEarned,
  earnedAt,
}: IAchievementCardProps) {
  const { t } = useTranslation();

  return (
    <article className={`${styles.card} ${isEarned ? '' : styles.locked}`}>
      <WallLamp isLit={isEarned} />
      <div className={styles.picture}>
        <SkeletonImage
          src={imageUrl ?? achievementsIcon}
          fallbackSrc={achievementsIcon}
          alt=""
          wrapperClassName={styles.canvas}
        />
        <img src={frameImg} alt="" className={styles.frame} />
        {!isEarned && (
          <span className={styles.lock}>
            <LockIcon />
          </span>
        )}
      </div>

      <BrassPlate isEmpty={!isEarned} className={styles.plate}>
        <h3>{title}</h3>
      </BrassPlate>
      <CarvedPanel className={styles.text}>
        <p>{description}</p>
        <p className={styles.status}>
          {!isEarned
            ? t('achievements.locked')
            : earnedAt
              ? t('achievements.earnedAt', { date: formatDate(earnedAt) })
              : t('achievements.completed')}
        </p>
      </CarvedPanel>
    </article>
  );
}
