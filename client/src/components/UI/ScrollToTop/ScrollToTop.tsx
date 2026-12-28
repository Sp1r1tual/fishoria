import { useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { useScrolled } from '@/hooks/ui/useScrolled';

import { ChevronIcon } from '../icons/ChevronIcon';

import styles from './ScrollToTop.module.css';

export const ScrollToTop = () => {
  const { t } = useTranslation();
  const isVisible = useScrolled(400);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const scrollToTop = () => {
    buttonRef.current?.blur();
    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    });
  };

  return (
    <div className={styles.wrapper}>
      <button
        ref={buttonRef}
        className={`${styles.scrollToTop} ${isVisible ? styles.visible : ''}`}
        onClick={scrollToTop}
        aria-label={t('landing.scrollToTop')}
        type="button"
      >
        <ChevronIcon to="up" />
      </button>
    </div>
  );
};
