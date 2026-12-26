import type { ReactNode } from 'react';
import Skeleton from 'react-loading-skeleton';

import { ProgressBar } from '../ProgressBar/ProgressBar';

import styles from './ProgressSummary.module.css';

interface IProgressSummaryProps {
  label: string;
  value: number;
  max: number;
  isCompact?: boolean;
  children?: ReactNode;
}

export const ProgressSummary = ({
  label,
  value,
  max,
  isCompact = false,
  children,
}: IProgressSummaryProps) => (
  <div className={`panel ${styles.summary} ${isCompact ? styles.compact : ''}`}>
    <div className={styles.row}>
      <span className={styles.label}>{label}</span>
      {children}
    </div>
    <ProgressBar value={value} max={max} className={styles.bar} />
  </div>
);

export const ProgressSummarySkeleton = ({
  isCompact = false,
}: Pick<IProgressSummaryProps, 'isCompact'>) => (
  <div className={`panel ${styles.summary} ${isCompact ? styles.compact : ''}`}>
    <div className={styles.row}>
      <Skeleton width={150} height={18} />
    </div>
    <ProgressBar value={0} max={1} className={styles.bar} />
  </div>
);
