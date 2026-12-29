import { ProgressBar } from '../UI/ProgressBar/ProgressBar';

import styles from './Gear.module.css';

interface IConditionBarProps {
  value: number;
  max: number;
  label: string;
  color: string;
}

export function ConditionBar({ value, max, label, color }: IConditionBarProps) {
  return (
    <div className={styles['gear-item__condition-wrap']}>
      <span className={styles['gear-item__condition-text']} style={{ color }}>
        {label}
      </span>
      <ProgressBar
        value={value}
        max={max}
        color={color}
        className={styles['gear__condition-bar']}
      />
    </div>
  );
}
