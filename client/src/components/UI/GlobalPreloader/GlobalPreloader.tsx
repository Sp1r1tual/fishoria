import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { Bubbles } from '../Bubbles/Bubbles';

import styles from './GlobalPreloader.module.css';

interface GlobalPreloaderProps {
  isInline?: boolean;
  className?: string;
}

export const GlobalPreloader = ({
  isInline = false,
  className = '',
}: GlobalPreloaderProps) => {
  const { t } = useTranslation();

  useEffect(() => {
    if (isInline) return;

    document.body.style.overflow = 'hidden';
    document.body.style.touchAction = 'none';

    return () => {
      document.body.style.overflow = '';
      document.body.style.touchAction = '';
    };
  }, [isInline]);

  return (
    <div
      className={`${styles.globalPreloader} ${
        isInline ? styles.inline : ''
      } ${className}`}
      role="status"
      aria-label={t('common.loading')}
    >
      <Bubbles />
      <div className={styles.loaderContent}>
        <img
          src="/images/main_loading.webp"
          alt=""
          className={styles.loaderImage}
        />
      </div>
    </div>
  );
};
