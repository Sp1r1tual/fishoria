import { useEffect, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { WoodyButton } from '../buttons/WoodyButton/WoodyButton';
import { InfoButton } from '../buttons/InfoButton/InfoButton';

import styles from './ScreenHeader.module.css';

interface ScreenHeaderProps {
  title?: string;
  titleIcon?: string;
  onBack?: () => void;
  headerExtra?: ReactNode;
  showBack?: boolean;
  onInfo?: () => void;
  sticky?: boolean;
}

export function ScreenHeader({
  title,
  titleIcon,
  onBack,
  headerExtra,
  showBack = true,
  onInfo,
  sticky = false,
}: ScreenHeaderProps) {
  const { t } = useTranslation();
  const canGoBack = showBack && !!onBack;
  const onBackRef = useRef(onBack);

  useEffect(() => {
    onBackRef.current = onBack;
  });

  // An open window or list takes the key first: it closes instead.
  useEffect(() => {
    if (!canGoBack) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (e.target instanceof HTMLInputElement) e.target.blur();
      else onBackRef.current?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [canGoBack]);

  return (
    <div className={`${styles.wrapper} ${sticky ? styles.sticky : ''}`}>
      <header className={`panel ${styles.header}`}>
        <div className={styles.back_wrapper}>
          {canGoBack && (
            <WoodyButton
              id="btn-back"
              variant="brown"
              size="sm"
              isBackBtn
              onClick={onBack}
              label={t('nav.back')}
            />
          )}
        </div>

        <div className={styles.title_group}>
          {titleIcon && (
            <img src={titleIcon} alt="" className={styles.title_icon} />
          )}
          <h2 className={styles.title}>{title}</h2>
        </div>

        <div className={styles.header_extra}>
          {headerExtra}
          {onInfo && <InfoButton onClick={onInfo} />}
        </div>
      </header>
    </div>
  );
}
