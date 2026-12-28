import { Children, type ReactNode } from 'react';

import { useMediaQuery } from '@/hooks/ui/useMediaQuery';

import styles from './Quests.module.css';

export const QuestBoard = ({ children }: { children: ReactNode }) => (
  <section className={styles.board}>{children}</section>
);

export const BoardMessage = ({ children }: { children: ReactNode }) => (
  <div className={styles.message}>
    <p className={styles.sheet}>{children}</p>
  </div>
);

interface ISheetsProps {
  isSmall?: boolean;
  children: ReactNode;
}

/** Columns and not rows: an opened list moves only the sheets under it. */
export function Sheets({ isSmall = false, children }: ISheetsProps) {
  const isWide = useMediaQuery('(min-width: 961px)');
  const isPhone = useMediaQuery('(max-width: 639px)');
  const sheets = Children.toArray(children);
  const count = (isPhone ? 1 : isWide ? 3 : 2) + (isSmall ? 1 : 0);

  return (
    <div className={`${styles.sheets} ${isSmall ? styles.sheets_small : ''}`}>
      {Array.from({ length: count }, (_, column) => (
        <ul key={column} className={styles.column}>
          {sheets.filter((_, i) => i % count === column)}
        </ul>
      ))}
    </div>
  );
}
