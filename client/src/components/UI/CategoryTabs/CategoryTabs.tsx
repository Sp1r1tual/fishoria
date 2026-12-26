import { useCallback, useEffect, useRef, useState } from 'react';

import { useCenteredItem } from '@/hooks/ui/useCenteredItem';
import { useSlidingBar } from '@/hooks/ui/useSlidingBar';

import { WoodyButton } from '../buttons/WoodyButton/WoodyButton';
import { Panel } from '../Panel/Panel';

import styles from './CategoryTabs.module.css';

interface ICategoryTabsProps<T extends string> {
  tabs: readonly { id: T; label: string }[];
  activeTab: T;
  onChange: (tab: T) => void;
  /** In the window over the lake there is less room. */
  isCompact?: boolean;
}

/**
 * A row of categories. What does not fit fades out and can be scrolled to.
 * It stays above the list, but gives way to it on the way down.
 */
export function CategoryTabs<T extends string>({
  tabs,
  activeTab,
  onChange,
  isCompact = false,
}: ICategoryTabsProps<T>) {
  const rowRef = useRef<HTMLDivElement>(null);
  const { startRef, barRef, state, goToStart } = useSlidingBar();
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
                onClick={() => {
                  onChange(id);
                  goToStart();
                }}
                label={label}
              />
            ))}
          </div>
        </Panel>
      </div>
    </>
  );
}
