import type { ReactNode } from 'react';

import styles from './SectionHeader.module.css';

interface ISectionHeaderProps {
  title: string;
  /** What stands opposite the title: filters, buttons. */
  children?: ReactNode;
  /** Below it is something that cannot be undone. */
  isDanger?: boolean;
}

/** The title of a panel, the same on every page. */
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
