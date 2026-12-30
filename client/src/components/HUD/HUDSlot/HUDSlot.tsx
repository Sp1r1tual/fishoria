import styles from './HUDSlot.module.css';

interface IHUDSlotProps {
  id?: string;
  label: string;
  children?: React.ReactNode;
  badge?: React.ReactNode;
  onClick?: () => void;
  isPressed?: boolean;
  isExpanded?: boolean;
  disabled?: boolean;
  attention?: boolean;
  /** The player does not have the thing yet: a press offers to buy it. */
  isForSale?: boolean;
}

/**
 * A round button of the bottom bar. A real <button>, not a div: only so the
 * Space that hooks the fish does not also press the slot clicked last.
 */
export function HUDSlot({
  id,
  label,
  children,
  badge,
  onClick,
  isPressed,
  isExpanded,
  disabled = false,
  attention = false,
  isForSale = false,
}: IHUDSlotProps) {
  const circleClass = [
    styles['hud-slot__circle'],
    isPressed || isExpanded ? styles['hud-slot__circle--active'] : '',
    attention ? styles['hud-slot__circle--attention'] : '',
  ]
    .filter(Boolean)
    .join(' ');

  const marker = attention ? '!' : isForSale ? '+' : null;

  return (
    <div className={styles['hud-slot']}>
      <button
        id={id}
        type="button"
        className={circleClass}
        onClick={onClick}
        disabled={disabled}
        title={label}
        aria-label={label}
        aria-pressed={isPressed}
        aria-expanded={isExpanded}
      >
        {children}
        {marker && (
          <span
            className={`${styles['hud-slot__marker']} ${attention ? '' : styles['hud-slot__marker--sale']}`}
          >
            {marker}
          </span>
        )}
      </button>
      {badge !== undefined && (
        <div className={styles['hud-slot__badge']}>{badge}</div>
      )}
    </div>
  );
}
