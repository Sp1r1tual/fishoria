import type { ReactNode } from 'react';

import styles from './SectionHeader.module.css';

interface ISectionHeaderProps {
  title: string;
  children?: ReactNode;
  isDanger?: boolean;
}

export const SectionHeader = ({
  title,
  children,
  isDanger = false,
}: ISectionHeaderProps) => (
  <div className={`${styles.header} ${isDanger ? styles.danger : ''}`}>
    <h2 className={styles.title}>{title}</h2>
    {children}
  </div>
);
