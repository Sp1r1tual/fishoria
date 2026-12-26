import { useTranslation } from 'react-i18next';

import type { INews } from '@/services/news.service';

import { SkeletonImage } from '../UI/skeletons/SkeletonImage/SkeletonImage';

import { formatDate } from '@/common/utils/date.util';
import { getNewsExcerpt } from './news-text';

import newsIcon from '@/assets/ui/news.webp';

import styles from './News.module.css';

interface INewsCardProps {
  item: INews;
  isRead: boolean;
  /** The latest one: it takes the whole row. */
  isMain?: boolean;
  onOpen: () => void;
}

export function NewsCard({
  item,
  isRead,
  isMain = false,
  onOpen,
}: INewsCardProps) {
  const { t, i18n } = useTranslation();

  return (
    <article
      className={`panel ${styles.card} ${isMain ? styles.main : ''} ${
        isRead ? '' : styles.unread
      }`}
    >
      <SkeletonImage
        src={item.imageUrl || newsIcon}
        fallbackSrc={newsIcon}
        alt=""
        objectFit={item.imageUrl ? 'cover' : 'contain'}
        wrapperClassName={`${styles.picture} ${
          item.imageUrl ? '' : styles.no_picture
        }`}
      />

      <div className={styles.body}>
        <p className={styles.date}>
          {!isRead && (
            <span className={styles.badge}>{t('news.newBadge')}</span>
          )}
          {formatDate(item.createdAt, 'date', i18n.language)}
        </p>
        <h3 className={styles.title}>
          {/* The whole card is pressed: the button covers it. */}
          <button type="button" className={styles.open} onClick={onOpen}>
            {item.title}
          </button>
        </h3>
        <p className={styles.excerpt}>{getNewsExcerpt(item.content)}</p>
        <span className={styles.more} aria-hidden="true">
          {t('news.readMore')}
        </span>
      </div>
    </article>
  );
}
