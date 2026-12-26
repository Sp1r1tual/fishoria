import Skeleton, { SkeletonTheme } from 'react-loading-skeleton';

import {
  BrassPlate,
  CabinWall,
  CarvedPanel,
  WallLamp,
} from '../UI/Cabin/Cabin';
import { ProgressSummarySkeleton } from '../UI/ProgressSummary/ProgressSummary';

import frameImg from '@/assets/trophies/frame.webp';

import styles from './Achievements.module.css';

const CARDS = [1, 2, 3];

/** The same wall with empty frames: the lamps are lit when it is known where. */
export const AchievementsSkeleton = ({ label }: { label: string }) => (
  <section className={styles.content}>
    <ProgressSummarySkeleton />
    <SkeletonTheme baseColor="#4a3825" highlightColor="#5d4831">
      <CabinWall label={label} className={styles.wall}>
        {CARDS.map((i) => (
          <article key={i} className={`${styles.card} ${styles.locked}`}>
            <WallLamp isLit={false} />
            <div className={styles.picture}>
              <div className={`${styles.canvas} ${styles.blank}`} />
              <img src={frameImg} alt="" className={styles.frame} />
            </div>
            <BrassPlate isEmpty className={styles.plate}>
              <h3>
                <Skeleton width={110} />
              </h3>
            </BrassPlate>
            <CarvedPanel className={styles.text}>
              <p>
                <Skeleton width="90%" />
                <Skeleton width="60%" />
              </p>
              <p className={styles.status}>
                <Skeleton width={120} />
              </p>
            </CarvedPanel>
          </article>
        ))}
      </CabinWall>
    </SkeletonTheme>
  </section>
);
