import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useNewsState } from '@/hooks/game/useNewsState';
import { useGoBack } from '@/hooks/ui/useGoBack';

import { WoodyButton } from '../UI/buttons/WoodyButton/WoodyButton';
import { CheckAllIcon } from '../UI/icons/CheckAllIcon';
import { ScreenContainer } from '../UI/ScreenContainer/ScreenContainer';
import { ErrorView } from '../UI/ErrorView/ErrorView';
import { NewsCard } from './NewsCard';
import { NewsReader } from './NewsReader';
import { NewsSkeleton } from './NewsSkeleton';

import newsIcon from '@/assets/ui/news.webp';

import styles from './News.module.css';

export function News() {
  const { t } = useTranslation();
  const goBack = useGoBack();
  const {
    news,
    isLoading,
    isError,
    refetch,
    readIds,
    markAsRead,
    markAllAsRead,
    hasUnread,
  } = useNewsState();

  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <ScreenContainer
      title={t('news.title')}
      titleIcon={newsIcon}
      onBack={goBack}
      width="lg"
      headerExtra={
        hasUnread ? (
          <WoodyButton
            variant="green"
            size="sm"
            className={styles.read_all}
            icon={<CheckAllIcon />}
            title={t('news.markAllRead')}
            aria-label={t('news.markAllRead')}
            onClick={markAllAsRead}
            label={t('news.markAllRead')}
          />
        ) : undefined
      }
    >
      {isLoading ? (
        <NewsSkeleton />
      ) : isError ? (
        <div className="panel fade-in">
          <ErrorView message={t('news.loadError')} onRetry={() => refetch()} />
        </div>
      ) : news.length > 0 ? (
        <section className={styles.list}>
          {news.map((item, index) => (
            <NewsCard
              key={item.id}
              item={item}
              isRead={readIds.includes(item.id)}
              isMain={index === 0}
              onOpen={() => {
                setOpenId(item.id);
                markAsRead(item.id);
              }}
            />
          ))}
        </section>
      ) : (
        <div className={`panel ${styles.empty}`}>
          <img src={newsIcon} alt="" />
          <p>{t('news.noNews')}</p>
        </div>
      )}

      <NewsReader
        item={news.find(({ id }) => id === openId)}
        onClose={() => setOpenId(null)}
      />
    </ScreenContainer>
  );
}
