import type { CSSProperties, ReactNode } from 'react';

import { getPercent } from '@/common/utils/percent.util';

import styles from './ProgressBar.module.css';

const COLORS = ['gold', 'green', 'blue'] as const;
type ColorType = (typeof COLORS)[number];

interface IProgressBarProps {
  value: number;
  max: number;
  color?: ColorType | (string & {});
  className?: string;
  children?: ReactNode;
}

export function ProgressBar({
  value,
  max,
  color = 'gold',
  className = '',
  children,
}: IProgressBarProps) {
  const common = COLORS.find((name) => name === color);
  const style: CSSProperties = { width: `${getPercent(value, max)}%` };
  if (!common) style.background = color;

  return (
    <span className={`${styles.bar} ${className}`}>
      <span
        className={`${styles.fill} ${common ? styles[common] : ''}`}
        style={style}
      />
      {children}
    </span>
  );
}
