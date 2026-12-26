import type { ReactNode } from 'react';

import styles from './Panel.module.css';

interface PanelProps {
  children: ReactNode;
  className?: string;
}

export function Panel({ children, className = '' }: PanelProps) {
  return <div className={`panel ${styles.panel} ${className}`}>{children}</div>;
}
