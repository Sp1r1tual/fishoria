import styles from './HUDSlot.module.css';

interface IHUDSlotProps {
  label: string;
  children?: React.ReactNode;
  badge?: React.ReactNode;
  onClick?: () => void;
  /** For a switch. */
  isPressed?: boolean;
  /** For a button that opens a list. */
  isExpanded?: boolean;
  disabled?: boolean;
  attention?: boolean;
}

/**
 * A round button of the bottom bar. A real <button>, not a div: only so the
 * Space that hooks the fish does not also press the slot clicked last.
 */
export function HUDSlot({
  label,
  children,
  badge,
  onClick,
  isPressed,
  isExpanded,
  disabled = false,
  attention = false,
}: IHUDSlotProps) {
  const circleClass = [
    styles['hud-slot__circle'],
    isPressed || isExpanded ? styles['hud-slot__circle--active'] : '',
    attention ? styles['hud-slot__circle--attention'] : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={styles['hud-slot']}>
      <button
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
        {attention && (
          <span className={styles['hud-slot__attention-marker']}>!</span>
        )}
      </button>
      {badge !== undefined && (
        <div className={styles['hud-slot__badge']}>{badge}</div>
      )}
    </div>
  );
}
