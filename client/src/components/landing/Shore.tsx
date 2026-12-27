import { useRef } from 'react';

import { useLakeView } from '@/hooks/ui/useLakeView';

import { MOBILE_VIEW, SHORE_LAKE, SHORE_VIEW } from './shore-views';

import styles from './Shore.module.css';

const NOON = 13;
/** On a big screen it must be as sharp as the picture. */
const MAX_WIDTH = window.innerWidth > 960 ? 2300 : 1700;

/** The view over the water. It is always day here, whatever the game clock. */
export const Shore = () => {
  const viewRef = useRef<HTMLDivElement>(null);
  useLakeView(viewRef, {
    lake: SHORE_LAKE,
    hour: NOON,
    maxWidth: MAX_WIDTH,
    className: styles.live,
  });

  return (
    <div className={styles.shore} aria-hidden="true">
      <div ref={viewRef} className={styles.view}>
        <picture>
          <source media={MOBILE_VIEW} srcSet={SHORE_VIEW.mobile} />
          <img
            src={SHORE_VIEW.wide}
            srcSet={SHORE_VIEW.srcSet}
            sizes={SHORE_VIEW.sizes}
            alt=""
            fetchPriority="high"
          />
        </picture>
      </div>
      <span className={styles.shade} />
    </div>
  );
};
