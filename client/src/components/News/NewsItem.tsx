import ReactMarkdown from 'react-markdown';
import { useTranslation } from 'react-i18next';

import { useScrollReveal } from '@/hooks/ui/useScrollReveal';

import { SkeletonImage } from '../UI/skeletons/SkeletonImage/SkeletonImage';
import { WoodyButton } from '../UI/buttons/WoodyButton/WoodyButton';

import type { INews } from '@/services/news.service';

import { formatDate } from '@/common/utils/date.util';

import styles from './News.module.css';

interface INewsItemProps {
  item: INews;
  isRead: boolean;
  index: number;
  markAsRead: (id: string) => void;
}

export function NewsItem({ item, isRead, index, markAsRead }: INewsItemProps) {
  const { t, i18n } = useTranslation();
  const { elementRef, isVisible } = useScrollReveal({
    threshold: 0.15,
    triggerOnce: true,
    rootMargin: '0px 0px 0px 0px',
  });

  const shouldAnimate = index > 0;
  const isActuallyVisible = isVisible || !shouldAnimate;

  return (
    <article
      ref={shouldAnimate ? (elementRef as React.RefObject<HTMLElement>) : null}
      className={`${styles.newsItem} ${isRead ? styles['newsItem--read'] : styles['newsItem--unread']} ${!item.imageUrl ? styles['newsItem--no-image'] : ''} ${isActuallyVisible ? styles['newsItem--visible'] : styles['newsItem--hidden']} ${!shouldAnimate ? styles['newsItem--no-animate'] : ''}`}
      style={{
        transitionDelay:
          isActuallyVisible && shouldAnimate ? `${(index % 4) * 0.07}s` : '0s',
      }}
    >
      {!isRead && (
        <div className={styles.newsItem__unreadBadge}>{t('news.newBadge')}</div>
      )}
      {item.imageUrl && (
        <div className={styles.newsItem__imageWrap}>
          <a href={item.imageUrl} target="_blank" rel="noreferrer">
            <SkeletonImage
              src={item.imageUrl}
              alt={item.title}
              width="100%"
              height="var(--news-image-height)"
              skeletonHeight="var(--news-image-height)"
              className={styles.newsItem__image}
            />
          </a>
        </div>
      )}
      <div className={styles.newsItem__body}>
        <h3 className={styles.newsItem__title}>{item.title}</h3>
        <div className={styles.newsItem__markdown}>
          <ReactMarkdown
            components={{
              // A picture is a block here, and a <p> cannot hold blocks.
              p: ({ node, children }) =>
                node?.children.some(
                  (child) =>
                    child.type === 'element' && child.tagName === 'img',
                ) ? (
                  <div>{children}</div>
                ) : (
                  <p>{children}</p>
                ),
              img: ({ src, alt }) => (
                <a
                  href={src}
                  target="_blank"
                  rel="noreferrer"
                  className={styles.newsItem__imageLink}
                >
                  <SkeletonImage
                    src={src || ''}
                    alt={alt || t('news.openImage')}
                    height="auto"
                    width="100%"
                    objectFit="contain"
                    wrapperClassName={styles.newsItem__markdownImage}
                  />
                </a>
              ),
            }}
          >
            {item.content}
          </ReactMarkdown>
        </div>
        <div className={styles.newsItem__footer}>
          <span className={styles.newsItem__date}>
            {formatDate(item.createdAt, 'date', i18n.language)}
          </span>
          {!isRead && (
            <WoodyButton
              variant="brown"
              size="sm"
              onClick={() => markAsRead(item.id)}
              label={t('news.markRead')}
            />
          )}
        </div>
      </div>
    </article>
  );
}
