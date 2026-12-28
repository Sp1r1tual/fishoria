import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

import type { IBox } from './rudi-place';
import { findTarget, getBox, isSameBox, watchPage } from './rudi-target';

import styles from './RudiRing.module.css';

interface IRudiRingProps {
  target: string;
  /** The rest of the page goes darker, or the eye looks at everything. */
  isDimmedAround?: boolean;
}

/** A bright ring round the button he speaks of. */
export function RudiRing({ target, isDimmedAround = false }: IRudiRingProps) {
  const [box, setBox] = useState<IBox>();

  useEffect(
    () =>
      watchPage(() => {
        const element = findTarget(target);
        const next = element ? getBox(element) : undefined;
        setBox((now) => (isSameBox(now, next) ? now : next));
      }),
    [target],
  );

  if (!box) return null;

  return createPortal(
    <div
      aria-hidden="true"
      className={`${styles.ring} ${isDimmedAround ? styles.dimmed : ''}`}
      style={{
        left: box.left,
        top: box.top,
        width: box.right - box.left,
        height: box.bottom - box.top,
      }}
    />,
    document.body,
  );
}
