import { useLayoutEffect, useRef, useState } from 'react';

import { useClickSound } from '@/hooks/audio/useSoundEffect';

import styles from './SlidingTextTabs.module.css';

interface TabItem {
  id: string;
  label: string;
}

interface SlidingTextTabsProps {
  activeTab: string;
  onChange: (tabId: string) => void;
  tabs: readonly TabItem[];
}

export function SlidingTextTabs({
  activeTab,
  onChange,
  tabs,
}: SlidingTextTabsProps) {
  const playClick = useClickSound();
  const containerRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLButtonElement>(null);
  const [line, setLine] = useState<{ left: number; width: number } | null>(
    null,
  );

  // Every tab is as wide as its word, so the line is measured: at the choice,
  // and when the size changes (the font has loaded, another language).
  useLayoutEffect(() => {
    const measure = () => {
      const button = activeRef.current;
      if (button) {
        setLine({ left: button.offsetLeft, width: button.offsetWidth });
      }
    };
    measure();

    const observer = new ResizeObserver(measure);
    if (containerRef.current) observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [activeTab]);

  return (
    <div ref={containerRef} className={styles['tabs-container']} role="group">
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            ref={isActive ? activeRef : undefined}
            type="button"
            aria-pressed={isActive}
            onClick={() => {
              playClick();
              onChange(tab.id);
            }}
            className={`${styles['tab-button']} ${isActive ? styles['active'] : ''}`}
          >
            {tab.label}
          </button>
        );
      })}
      {line && <span className={styles['underline']} style={line} />}
    </div>
  );
}
