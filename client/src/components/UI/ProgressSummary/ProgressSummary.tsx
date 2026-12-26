import type { ReactNode } from 'react';
import Skeleton from 'react-loading-skeleton';

import { ProgressBar } from '../ProgressBar/ProgressBar';

import styles from './ProgressSummary.module.css';

interface IProgressSummaryProps {
  label: string;
  value: number;
  max: number;
  /** Opposite the label: what is waiting for the player. */
  children?: ReactNode;
}

/** How much of everything on the page is already done. */
export const ProgressSummary = ({
  label,
  value,
  max,
  children,
}: IProgressSummaryProps) => (
  <div className={`panel ${styles.summary}`}>
    <div className={styles.row}>
      <span className={styles.label}>{label}</span>
      {children}
    </div>
    <ProgressBar value={value} max={max} className={styles.bar} />
  </div>
);

/** While it is not known: of the same height. */
export const ProgressSummarySkeleton = () => (
  <div className={`panel ${styles.summary}`}>
    <div className={styles.row}>
      <Skeleton width={150} height={18} />
    </div>
    <ProgressBar value={0} max={1} className={styles.bar} />
  </div>
);
