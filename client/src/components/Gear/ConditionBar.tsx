import { ProgressBar } from '../UI/ProgressBar/ProgressBar';

interface IConditionBarProps {
  value: number;
  max: number;
  label: string;
  color: string;
  styles: Record<string, string>;
}

export function ConditionBar({
  value,
  max,
  label,
  color,
  styles,
}: IConditionBarProps) {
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
