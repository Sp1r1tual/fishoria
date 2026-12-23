import type { ReactNode } from 'react';

import styles from './Collapse.module.css';

interface CollapseProps {
  isOpen: boolean;
  children: ReactNode;
  className?: string;
}

/** Opens to the real height of its content, however long it is. */
export function Collapse({ isOpen, children, className }: CollapseProps) {
  return (
    <div className={`${styles.collapse} ${isOpen ? styles.open : ''}`}>
      <div className={styles.clip}>
        <div className={className}>{children}</div>
      </div>
    </div>
  );
}
