import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';

import { ScreenContainer } from '@/components/UI/ScreenContainer/ScreenContainer';
import { ErrorView } from '@/components/UI/ErrorView/ErrorView';
import { SkeletonImage } from '@/components/UI/skeletons/SkeletonImage/SkeletonImage';
import { AchievementsSkeleton } from './AchievementsSkeleton';

import { usePlayerQuery } from '@/queries/player.queries';
import { useAchievements } from '@/queries/achievement.queries';

import achievementsIcon from '@/assets/ui/achievements.webp';

import styles from './Achievements.module.css';

export function Achievements() {
  const navigate = useNavigate();
  const { t } = useTranslation();

  const {
    data: allAchievements,
    isLoading: isAchLoading,
    refetch,
  } = useAchievements();
  const { data: player, isLoading: isPlayerLoading } = usePlayerQuery();

  const isLoading = isAchLoading || isPlayerLoading;
  const [isLateContent] = useState(isLoading);
  const lateFade = isLateContent ? 'fade-in' : '';

  const playerAchIds = new Set(
    (player?.playerAchievements || []).map(
      (pa: { achievementId: string }) => pa.achievementId,
    ),
  );

  const achievements =
    allAchievements && [...allAchievements].sort((a, b) => a.order - b.order);

  return (
    <ScreenContainer
      title={t('achievements.title', 'Achievements')}
      titleIcon={achievementsIcon}
      onBack={() => navigate('/')}
      width="md"
    >
      <section className={styles['achievements__content']}>
        {isLoading ? (
          <AchievementsSkeleton />
        ) : !achievements ? (
          <article className="glass fade-in">
            <ErrorView
              message={t('achievements.loadError')}
              onRetry={() => refetch()}
            />
          </article>
        ) : achievements.length > 0 ? (
          <div className={`${styles.achievement_list} ${lateFade}`}>
            {achievements.map(
              (ach: {
                id: string;
                title: string;
                description: string;
                imageUrl: string;
                order: number;
              }) => {
                const isCompleted = playerAchIds.has(ach.id);

                return (
                  <article
                    key={ach.id}
                    className={`glass ${styles.achievement_card} ${
                      isCompleted ? styles['achievement_card--completed'] : ''
                    }`}
                  >
                    <div className={styles.achievement_card__header}>
                      {ach.imageUrl && (
                        <SkeletonImage
                          src={ach.imageUrl}
                          alt=""
                          wrapperClassName={styles.achievement_card__image}
                        />
                      )}
                      <div className={styles.achievement_card__info}>
                        <h3 className={styles.achievement_card__title}>
                          {ach.title}
                        </h3>
                        <p className={styles.achievement_card__desc}>
                          {ach.description}
                        </p>
                      </div>
                    </div>

                    <div className={styles.achievement_card__footer}>
                      {isCompleted ? (
                        <div className={styles.claimed_badge}>
                          <span>✓ {t('achievements.completed')}</span>
                        </div>
                      ) : (
                        <div className={styles.locked_badge}>
                          <span>{t('achievements.locked')}</span>
                        </div>
                      )}
                    </div>
                  </article>
                );
              },
            )}
          </div>
        ) : (
          <article className={`glass ${lateFade} ${styles.empty_state}`}>
            <p>{t('achievements.empty')}</p>
          </article>
        )}
      </section>
    </ScreenContainer>
  );
}
