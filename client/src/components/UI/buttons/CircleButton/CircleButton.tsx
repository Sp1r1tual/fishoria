import { useCallback, type MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { useClickSound } from '@/hooks/audio/useSoundEffect';

import { CloseIcon } from '../../icons/CloseIcon';

import styles from './CircleButton.module.css';

interface ICircleButtonProps {
  onClick: (e: MouseEvent) => void;
  variant?: 'brown' | 'green' | 'glass';
  size?: 'xs' | 'sm' | 'md' | 'lg';
  icon?: React.ReactNode;
  className?: string;
  title?: string;
  ariaLabel?: string;
  isExpanded?: boolean;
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
  isExpanded,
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
      aria-expanded={isExpanded}
      disabled={disabled}
      type="button"
    >
      <span className={styles.circle_btn__icon} aria-hidden="true">
        {icon ?? <CloseIcon />}
      </span>
    </button>
  );
};
