import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { useClickSound } from '@/hooks/audio/useSoundEffect';
import { useCenteredItem } from '@/hooks/ui/useCenteredItem';
import { usePageTurn } from '@/hooks/ui/usePageTurn';
import { useSlidingBar } from '@/hooks/ui/useSlidingBar';
import { useSwipe } from '@/hooks/ui/useSwipe';

import { WoodyButton } from '../buttons/WoodyButton/WoodyButton';
import { Panel } from '../Panel/Panel';

import styles from './CategoryTabs.module.css';

interface ICategoryTabsProps<T extends string> {
  tabs: readonly { id: T; label: string }[];
  activeTab: T;
  onChange: (tab: T) => void;
  isCompact?: boolean;
  /** The page that is turned. Without it the tabs are only a switch. */
  children?: ReactNode;
}

export function CategoryTabs<T extends string>({
  tabs,
  activeTab,
  onChange,
  isCompact = false,
  children,
}: ICategoryTabsProps<T>) {
  const rowRef = useRef<HTMLDivElement>(null);
  const { startRef, barRef, state, goToStart, getRoom } = useSlidingBar();
  const { zoneRef, leave, release } = usePageTurn(activeTab);
  const [hasMore, setHasMore] = useState({ left: false, right: false });

  const updateEdges = useCallback(() => {
    const row = rowRef.current;
    if (!row) return;
    const left = row.scrollLeft > 4;
    const right = row.scrollLeft + row.clientWidth < row.scrollWidth - 4;
    setHasMore((prev) =>
      prev.left === left && prev.right === right ? prev : { left, right },
    );
  }, []);

  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const observer = new ResizeObserver(updateEdges);
    observer.observe(row);
    return () => observer.disconnect();
  }, [updateEdges]);

  useCenteredItem(rowRef, activeTab);

  const playClick = useClickSound();
  const isResting = state === 'resting';

  const choose = (id: T) => {
    if (id !== activeTab) {
      const place = (tab: T) => tabs.findIndex((item) => item.id === tab);
      // The bar is at the edge: a short list must not pull it down.
      leave(place(id) > place(activeTab) ? 1 : -1, isResting ? 0 : getRoom());
    }
    onChange(id);
    goToStart();
  };

  useEffect(() => {
    if (isResting) release();
  });

  const swipe = useSwipe((direction) => {
    const index = tabs.findIndex(({ id }) => id === activeTab);
    const next = tabs[index + (direction === 'left' ? 1 : -1)];
    if (index < 0 || !next) return;
    playClick();
    choose(next.id);
  });

  return (
    <>
      <div ref={startRef} className={styles.start} />
      <div
        ref={barRef}
        className={`${styles.bar} ${styles[state]} ${
          isCompact ? styles.in_window : ''
        }`}
      >
        <Panel className={styles.panel}>
          <div
            ref={rowRef}
            className={`${styles.row} ${hasMore.left ? styles.more_left : ''} ${
              hasMore.right ? styles.more_right : ''
            }`}
            onScroll={updateEdges}
          >
            {tabs.map(({ id, label }) => (
              <WoodyButton
                key={id}
                variant={activeTab === id ? 'green' : 'brown'}
                size="sm"
                className={`${styles.tab} ${isCompact ? styles.compact : ''}`}
                aria-pressed={activeTab === id}
                onClick={() => choose(id)}
                label={label}
              />
            ))}
          </div>
        </Panel>
      </div>
      {children && (
        <div ref={zoneRef} className={styles.zone} {...swipe}>
          <div key={activeTab} data-page className={styles.page}>
            {children}
          </div>
        </div>
      )}
    </>
  );
}
