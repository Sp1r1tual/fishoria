import { Children, type ReactNode } from 'react';

import { useMediaQuery } from '@/hooks/ui/useMediaQuery';

import styles from './TwoColumns.module.css';

interface ITwoColumnsProps {
  children: ReactNode;
}

/**
 * Cards that unfold, two in a row where there is room. The columns do not
 * depend on each other: a card unfolds where it stands and moves only what is
 * below it.
 */
export function TwoColumns({ children }: ITwoColumnsProps) {
  const isWide = useMediaQuery('(min-width: 700px)');
  const cards = Children.toArray(children);

  if (!isWide) return <div className={styles.column}>{cards}</div>;

  // The last one without a pair goes under both columns.
  const pairedCount = cards.length - (cards.length % 2);
  const paired = cards.slice(0, pairedCount);

  return (
    <div className={styles.column}>
      {paired.length > 0 && (
        <div className={styles.columns}>
          {[0, 1].map((side) => (
            <div key={side} className={styles.column}>
              {paired.filter((_, i) => i % 2 === side)}
            </div>
          ))}
        </div>
      )}
      {cards.slice(pairedCount)}
    </div>
  );
}
