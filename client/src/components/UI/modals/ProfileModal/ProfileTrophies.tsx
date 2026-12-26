import { useTranslation } from 'react-i18next';

import { SkeletonImage } from '../../skeletons/SkeletonImage/SkeletonImage';

import { useAchievements } from '@/queries/achievement.queries';

import achievementsIcon from '@/assets/ui/achievements.webp';

import styles from './ProfileModal.module.css';

interface ITrophy {
  id: string;
  title: string;
  imageUrl: string | null;
  order: number;
}

interface IProfileTrophiesProps {
  /** Without it the player is still loading: the size is the same. */
  earnedIds?: string[];
}

/** All the achievements of the game, those of the player first. */
export function ProfileTrophies({ earnedIds }: IProfileTrophiesProps) {
  const { t } = useTranslation();
  const { data: achievements } = useAchievements();

  const earned = new Set(earnedIds);
  const trophies: ITrophy[] = [...(achievements ?? [])].sort(
    (a: ITrophy, b: ITrophy) =>
      Number(earned.has(b.id)) - Number(earned.has(a.id)) || a.order - b.order,
  );
  if (trophies.length === 0) return null;

  return (
    <section className={`panel-inset ${styles.trophies}`}>
      <h3>
        {t('mainMenu.achievements')}
        <span>
          {earnedIds ? earned.size : '–'} / {trophies.length}
        </span>
      </h3>
      <ul>
        {trophies.map(({ id, title, imageUrl }) => (
          <li
            key={id}
            className={earned.has(id) ? '' : styles.locked}
            title={title}
          >
            <SkeletonImage
              src={imageUrl ?? achievementsIcon}
              fallbackSrc={achievementsIcon}
              alt=""
              wrapperClassName={styles.trophy}
            />
            <span className={styles.title}>{title}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
