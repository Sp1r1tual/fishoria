import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { useNewsState } from '@/hooks/game/useNewsState';

import { WoodyButton } from '../UI/buttons/WoodyButton/WoodyButton';
import { ScreenContainer } from '../UI/ScreenContainer/ScreenContainer';
import { ErrorView } from '../UI/ErrorView/ErrorView';
import { NewsSkeleton } from './NewsSkeleton';
import { NewsItem } from './NewsItem';

import type { INews } from '@/services/news.service';

import newsIcon from '@/assets/ui/news.webp';

import styles from './News.module.css';

export function News() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const {
    news,
    isLoading,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
    isError,
    isNextPageError,
    refetch,
    readIds,
    markAsRead,
    markAllAsRead,
    hasUnread,
  } = useNewsState({ isInfinite: true });

  const observerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    // After a failure the player asks for the next page with the button:
    // the marker is still on screen, so the observer would ask without end.
    if (!hasNextPage || isFetchingNextPage || isNextPageError) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          fetchNextPage();
        }
      },
      { threshold: 0.1, rootMargin: '100px' },
    );

    if (observerRef.current) observer.observe(observerRef.current);

    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, isNextPageError, fetchNextPage]);

  const [isLateContent] = useState(isLoading);

  return (
    <ScreenContainer
      title={t('news.title', 'News')}
      titleIcon={newsIcon}
      onBack={() => navigate('/')}
      headerExtra={
        hasUnread ? (
          <WoodyButton
            variant="green"
            size="sm"
            onClick={markAllAsRead}
            label={t('news.markAllRead')}
          />
        ) : undefined
      }
    >
      <div className={styles.news__content}>
        {isLoading ? (
          <NewsSkeleton />
        ) : isError ? (
          <div className="glass fade-in">
            <ErrorView
              message={t('news.loadError')}
              onRetry={() => refetch()}
            />
          </div>
        ) : news.length > 0 ? (
          <div className={styles.news__list}>
            {news.map((item: INews, index: number) => (
              <NewsItem
                key={item.id}
                item={item}
                isRead={readIds.includes(item.id)}
                index={index}
                markAsRead={markAsRead}
              />
            ))}
            {isFetchingNextPage && <NewsSkeleton count={1} />}
            {isNextPageError && !isFetchingNextPage && (
              <ErrorView
                message={t('news.loadError')}
                onRetry={() => fetchNextPage()}
              />
            )}
            <div ref={observerRef} style={{ height: '10px' }} />
          </div>
        ) : (
          <div
            className={`${styles.news__emptyState} ${isLateContent ? 'fade-in' : ''}`}
          >
            <div className={styles.news__emptyIcon} aria-hidden="true">
              📰
            </div>
            <p className={styles.news__emptyMessage}>{t('news.noNews')}</p>
          </div>
        )}
      </div>
    </ScreenContainer>
  );
}
