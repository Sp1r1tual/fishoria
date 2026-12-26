import type { ReactNode } from 'react';

import styles from './SideNav.module.css';

interface ISideNavProps {
  label: string;
  /** `mark`: a picture or a number before the title. */
  items: { title: string; mark: ReactNode }[];
  /** -1: none of them. */
  currentIndex: number;
  onChoose: (index: number) => void;
  className?: string;
}

/** The topics of a long page. It stays in sight beside the text. */
export const SideNav = ({
  label,
  items,
  currentIndex,
  onChoose,
  className = '',
}: ISideNavProps) => (
  <nav className={`panel ${styles.nav} ${className}`} aria-label={label}>
    {items.map(({ title, mark }, index) => (
      <button
        key={title}
        type="button"
        className={styles.item}
        aria-current={index === currentIndex}
        onClick={() => onChoose(index)}
      >
        <span className={styles.mark}>{mark}</span>
        {title}
      </button>
    ))}
  </nav>
);
