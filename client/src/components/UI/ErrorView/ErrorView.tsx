import { useTranslation } from 'react-i18next';

import { WoodyButton } from '../buttons/WoodyButton/WoodyButton';

import styles from './ErrorView.module.css';

interface IErrorViewProps {
  message?: string;
  className?: string;
  icon?: string;
  noPadding?: boolean;
  /** Shows a button that loads the content again. */
  onRetry?: () => void;
}

export function ErrorView({
  message,
  className = '',
  icon = '⚠️',
  noPadding = false,
  onRetry,
}: IErrorViewProps) {
  const { t } = useTranslation();

  return (
    <div
      className={`${styles.container} ${noPadding ? styles.noPadding : ''} ${className}`}
    >
      <div className={styles.icon} aria-hidden="true">
        {icon}
      </div>
      {message && <div className={styles.text}>{message}</div>}
      {onRetry && (
        <WoodyButton
          variant="green"
          size="sm"
          onClick={onRetry}
          label={t('common.retry')}
        />
      )}
    </div>
  );
}
