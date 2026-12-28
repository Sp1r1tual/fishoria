import Skeleton, { SkeletonTheme } from 'react-loading-skeleton';

import { CabinWall } from '../UI/Cabin/Cabin';
import { ProgressSummarySkeleton } from '../UI/ProgressSummary/ProgressSummary';
import { QuestBoard, Sheets } from './QuestBoard';

import styles from './Quests.module.css';

const SHEETS = [1, 2, 3, 4, 5, 6];

export const QuestsSkeleton = ({ label }: { label: string }) => (
  <section className={styles.content}>
    <ProgressSummarySkeleton />
    <CabinWall label={label} className={styles.wall}>
      <QuestBoard>
        <SkeletonTheme baseColor="#dccba2" highlightColor="#ebdfc0">
          <Sheets>
            {SHEETS.map((i) => (
              <li key={i} className={styles.sheet}>
                <div className={styles.picture}>
                  <Skeleton height="100%" containerClassName="skeleton-fill" />
                </div>
                <div className={styles.info}>
                  <Skeleton width="70%" height={20} />
                  <Skeleton count={2} />
                </div>
                <div className={styles.progress}>
                  <Skeleton height={10} />
                </div>
                <div className={styles.footer}>
                  <Skeleton width={120} height={26} />
                </div>
              </li>
            ))}
          </Sheets>
        </SkeletonTheme>
      </QuestBoard>
    </CabinWall>
  </section>
);
