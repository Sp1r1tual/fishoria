import Skeleton from 'react-loading-skeleton';

import { ProgressBar } from '../UI/ProgressBar/ProgressBar';
import { ProgressSummarySkeleton } from '../UI/ProgressSummary/ProgressSummary';
import { TwoColumns } from '../UI/TwoColumns/TwoColumns';

import styles from './Quests.module.css';

const CARDS = [1, 2, 3, 4, 5, 6];

export const QuestsSkeleton = () => (
  <section className={styles.content}>
    <ProgressSummarySkeleton />
    <TwoColumns>
      {CARDS.map((i) => (
        <article key={i} className={`panel ${styles.card}`}>
          <div className={styles.picture}>
            <Skeleton
              height="100%"
              borderRadius={13}
              containerClassName="skeleton-fill"
            />
          </div>
          <div className={styles.info}>
            <h3 className={styles.title}>
              <Skeleton width="60%" />
            </h3>
            <p className={styles.description}>
              <Skeleton width="85%" />
            </p>
          </div>
          <div className={styles.progress}>
            <span className={styles.counter}>
              <Skeleton width={70} />
            </span>
            <ProgressBar value={0} max={1} />
          </div>
          <div className={styles.footer}>
            <div className={styles.rewards}>
              <Skeleton width={78} height={36} borderRadius={20} />
              <Skeleton width={86} height={36} borderRadius={20} />
            </div>
          </div>
        </article>
      ))}
    </TwoColumns>
  </section>
);
