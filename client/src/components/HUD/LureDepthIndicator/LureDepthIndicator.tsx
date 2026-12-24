import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useAppSelector } from '@/hooks/core/useAppStore';

import { GameEvents } from '@/game/engine/GameEvents';

import styles from './LureDepthIndicator.module.css';

/** The scale goes to the other side when the lure comes this close to it... */
const CLEARANCE = 145;
/** ...and returns a bit later, so that it does not jump to and fro. */
const HYSTERESIS = 50;

/** Part of the way to the real depth that the line covers in a frame. */
const SMOOTHING = 0.25;

/** How deep the lure is: a line on a scale from the surface to the bottom. */
export function LureDepthIndicator() {
  const { t } = useTranslation();
  const phase = useAppSelector((s) => s.game.phase);

  const lureRef = useRef({ depth: 0, ground: 0 });
  const lineRef = useRef<HTMLDivElement>(null);
  const valueRef = useRef<HTMLSpanElement>(null);

  const [side, setSide] = useState<'left' | 'right'>('right');
  const [hasGround, setHasGround] = useState(false);

  const isVisible = phase === 'waiting' && hasGround;

  useEffect(
    () =>
      GameEvents.on('lureDepth', ({ depth, groundDepth, x, canvasWidth }) => {
        lureRef.current = { depth, ground: groundDepth };
        setHasGround(groundDepth > 0);

        if (x === undefined || canvasWidth === undefined) return;
        const gap = canvasWidth - x;
        setSide((current) => {
          if (gap < CLEARANCE) return 'left';
          return gap > CLEARANCE + HYSTERESIS ? 'right' : current;
        });
      }),
    [],
  );

  useEffect(() => {
    if (!isVisible) return;

    let { depth, ground } = lureRef.current;
    let frame = 0;

    const draw = () => {
      depth += (lureRef.current.depth - depth) * SMOOTHING;
      ground += (lureRef.current.ground - ground) * SMOOTHING;

      const share = Math.min(1, Math.max(0, depth / ground));
      if (lineRef.current) lineRef.current.style.top = `${share * 100}%`;
      if (valueRef.current) valueRef.current.textContent = depth.toFixed(1);

      frame = requestAnimationFrame(draw);
    };
    draw();

    return () => cancelAnimationFrame(frame);
  }, [isVisible]);

  if (!isVisible) return null;

  return (
    <div
      className={`${styles['depth-indicator']} ${styles[`depth-indicator--${side}`]}`}
    >
      <div className={styles['depth-indicator__track']}>
        <div ref={lineRef} className={styles['depth-indicator__line']} />
      </div>
      <span className={styles['depth-indicator__value']}>
        <span ref={valueRef} /> {t('units.m')}
      </span>
    </div>
  );
}
