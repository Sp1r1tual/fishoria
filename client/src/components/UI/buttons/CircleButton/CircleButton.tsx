import { useCallback, type MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { useClickSound } from '@/hooks/audio/useSoundEffect';

import { CloseIcon } from '../../icons/CloseIcon';

import styles from './CircleButton.module.css';

interface ICircleButtonProps {
  onClick: (e: MouseEvent) => void;
  variant?: 'brown' | 'glass';
  size?: 'xs' | 'sm' | 'md' | 'lg';
  /** The cross that closes, unless another one is given. */
  icon?: React.ReactNode;
  className?: string;
  title?: string;
  /** Accessible name. Defaults to `title`, or to "Close" for the cross. */
  ariaLabel?: string;
  disabled?: boolean;
}

export const CircleButton = ({
  onClick,
  variant = 'glass',
  size = 'md',
  icon,
  className = '',
  title,
  ariaLabel,
  disabled = false,
}: ICircleButtonProps) => {
  const { t } = useTranslation();
  const playClick = useClickSound();

  const handleClick = useCallback(
    (e: MouseEvent) => {
      playClick();
      if (onClick) onClick(e);
    },
    [onClick, playClick],
  );

  return (
    <button
      className={`${styles.circle_btn} ${styles[`circle_btn--${variant}`]} ${styles[`circle_btn--${size}`]} ${className}`}
      onClick={handleClick}
      title={title}
      aria-label={ariaLabel ?? title ?? (icon ? undefined : t('common.close'))}
      disabled={disabled}
      type="button"
    >
      <span className={styles.circle_btn__icon} aria-hidden="true">
        {icon ?? <CloseIcon />}
      </span>
    </button>
  );
};
