import { useRef, useState, type PointerEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { getDepthColor, getDepthLevels } from '@/common/utils/depth-scale.util';

import styles from './DebugLegend.module.css';

interface IDebugLegendProps {
  minDepth: number;
  maxDepth: number;
}

/** What the colours on the water mean. Can be dragged out of the way. */
export function DebugLegend({ minDepth, maxDepth }: IDebugLegendProps) {
  const { t } = useTranslation();
  const [shift, setShift] = useState({ x: 0, y: 0 });
  /** Where the legend may go from the place where it was taken. */
  const drag = useRef<{
    startX: number;
    startY: number;
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
  } | null>(null);

  const handleDown = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      startX: e.clientX - shift.x,
      startY: e.clientY - shift.y,
      minX: shift.x - box.left,
      maxX: shift.x + window.innerWidth - box.right,
      minY: shift.y - box.top,
      maxY: shift.y + window.innerHeight - box.bottom,
    };
  };

  const handleMove = (e: PointerEvent) => {
    if (!drag.current) return;
    const { startX, startY, minX, maxX, minY, maxY } = drag.current;
    setShift({
      x: Math.min(maxX, Math.max(minX, e.clientX - startX)),
      y: Math.min(maxY, Math.max(minY, e.clientY - startY)),
    });
  };

  const handleEnd = () => {
    drag.current = null;
  };

  return (
    <div
      className={styles.legend}
      style={{ translate: `${shift.x}px ${shift.y}px` }}
      onPointerDown={handleDown}
      onPointerMove={handleMove}
      onPointerUp={handleEnd}
      onPointerCancel={handleEnd}
    >
      <b className={styles.title}>{t('hud.depth')}</b>
      {getDepthLevels(minDepth, maxDepth).map((depth) => {
        const share = (depth - minDepth) / Math.max(0.1, maxDepth - minDepth);
        return (
          <div key={depth} className={styles.item}>
            <span
              className={styles.color}
              style={{ background: `rgb(${getDepthColor(share).join(' ')})` }}
            />
            <span className={styles.label}>
              {depth.toFixed(1)} {t('units.m')}
            </span>
          </div>
        );
      })}
    </div>
  );
}
