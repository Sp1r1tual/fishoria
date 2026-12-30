import { useEffect, useRef, type RefObject } from 'react';

import styles from './ScrollRail.module.css';

const MIN_THUMB = 0.14;

interface IScrollRailProps {
  listRef: RefObject<HTMLElement | null>;
  className?: string;
}

/** For touch screens: their own scrollbar is seen only during a scroll. */
export function ScrollRail({ listRef, className = '' }: IScrollRailProps) {
  const railRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const list = listRef.current;
    const rail = railRef.current;
    if (!list || !rail) return;

    const update = () => {
      const { clientHeight, scrollHeight, scrollTop } = list;
      const hidden = scrollHeight - clientHeight;
      rail.hidden = hidden <= 1;
      if (rail.hidden) return;
      const size = Math.max(MIN_THUMB, clientHeight / scrollHeight);
      const share = Math.min(1, Math.max(0, scrollTop / hidden));
      rail.style.setProperty('--view', `${clientHeight}px`);
      rail.style.setProperty('--size', `${size * 100}%`);
      rail.style.setProperty('--top', `${share * (1 - size) * 100}%`);
    };

    update();
    list.addEventListener('scroll', update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(list);
    for (const child of list.children) observer.observe(child);
    return () => {
      list.removeEventListener('scroll', update);
      observer.disconnect();
    };
  }, [listRef]);

  return (
    <span
      ref={railRef}
      className={`${styles.rail} ${className}`}
      hidden
      aria-hidden="true"
    >
      <span className={styles.thumb} />
    </span>
  );
}
