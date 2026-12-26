import Skeleton from 'react-loading-skeleton';

import styles from './News.module.css';

const CARDS = [0, 1, 2, 3];

export const NewsSkeleton = () => (
  <div className={styles.list}>
    {CARDS.map((i) => (
      <article
        key={i}
        className={`panel ${styles.card} ${i === 0 ? styles.main : ''}`}
      >
        <div className={styles.picture}>
          <Skeleton
            height="100%"
            borderRadius={0}
            containerClassName="skeleton-fill"
          />
        </div>
        <div className={styles.body}>
          <p className={styles.date}>
            <Skeleton width={120} height={20} borderRadius={20} />
          </p>
          <h3 className={styles.title}>
            <Skeleton width="92%" />
            <Skeleton width="55%" />
          </h3>
          <p className={styles.excerpt}>
            <Skeleton count={3} />
          </p>
          <span className={styles.more}>
            <Skeleton width={84} />
          </span>
        </div>
      </article>
    ))}
  </div>
);
