import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';

import { CabinBackdrop, CabinWall } from '../UI/Cabin/Cabin';
import { ScreenContainer } from '../UI/ScreenContainer/ScreenContainer';
import { ErrorView } from '../UI/ErrorView/ErrorView';
import { ProgressSummary } from '../UI/ProgressSummary/ProgressSummary';
import { AchievementCard, type IAchievement } from './AchievementCard';
import { AchievementsSkeleton } from './AchievementsSkeleton';

import { useAchievements } from '@/queries/achievement.queries';
import { usePlayerQuery } from '@/queries/player.queries';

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

  const earnedAt = new Map(
    (player?.playerAchievements ?? []).map((pa) => [
      pa.achievementId,
      pa.createdAt,
    ]),
  );

  const achievements: IAchievement[] | undefined =
    allAchievements &&
    [...allAchievements].sort(
      (a: IAchievement, b: IAchievement) =>
        Number(earnedAt.has(b.id)) - Number(earnedAt.has(a.id)) ||
        a.order - b.order,
    );
  const earnedCount =
    achievements?.filter(({ id }) => earnedAt.has(id)).length ?? 0;

  return (
    <ScreenContainer
      title={t('achievements.title')}
      titleIcon={achievementsIcon}
      onBack={() => navigate('/')}
      width="lg"
      backdrop={<CabinBackdrop />}
    >
      {isLoading ? (
        <AchievementsSkeleton label={t('achievements.title')} />
      ) : !achievements ? (
        <article className="panel fade-in">
          <ErrorView
            message={t('achievements.loadError')}
            onRetry={() => refetch()}
          />
        </article>
      ) : achievements.length > 0 ? (
        <section className={styles.content}>
          <ProgressSummary
            label={t('achievements.earned', {
              done: earnedCount,
              total: achievements.length,
            })}
            value={earnedCount}
            max={achievements.length}
            isCompact
          />
          <CabinWall label={t('achievements.title')} className={styles.wall}>
            {achievements.map((achievement) => (
              <AchievementCard
                key={achievement.id}
                achievement={achievement}
                isEarned={earnedAt.has(achievement.id)}
                earnedAt={earnedAt.get(achievement.id)}
              />
            ))}
          </CabinWall>
        </section>
      ) : (
        <article className={`panel ${styles.empty}`}>
          <p>{t('achievements.empty')}</p>
        </article>
      )}
    </ScreenContainer>
  );
}
