import { useState, useEffect, useRef } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { WoodyButton } from '@/components/UI/buttons/WoodyButton/WoodyButton';

import styles from './CookieConsent.module.css';

const CONSENT_KEY = 'web-fishing-cookie-consent';

export function CookieConsent() {
  const { t } = useTranslation();
  const [isVisible, setIsVisible] = useState(false);
  const barRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (localStorage.getItem(CONSENT_KEY)) return;

    const timer = setTimeout(() => setIsVisible(true), 1500);
    return () => clearTimeout(timer);
  }, []);

  // The footer grows by the height of the bar: every line of the page can be
  // scrolled above it.
  useEffect(() => {
    const bar = barRef.current;
    if (!isVisible || !bar) return;

    const { style } = document.documentElement;
    const observer = new ResizeObserver(() =>
      style.setProperty('--bottom-bar', `${bar.offsetHeight}px`),
    );
    observer.observe(bar);

    return () => {
      observer.disconnect();
      style.removeProperty('--bottom-bar');
    };
  }, [isVisible]);

  if (!isVisible) return null;

  return (
    <section
      ref={barRef}
      className={styles['cookie-consent']}
      aria-label={t('cookie.title')}
    >
      <p className={styles['cookie-consent__text']}>
        <span aria-hidden="true">🍪</span>{' '}
        <Trans
          t={t}
          i18nKey="cookie.description"
          components={{ privacy: <Link to="/privacy" /> }}
        />
      </p>
      <WoodyButton
        variant="green"
        size="sm"
        type="button"
        onClick={() => {
          localStorage.setItem(CONSENT_KEY, 'true');
          setIsVisible(false);
        }}
        label={t('cookie.accept')}
      />
    </section>
  );
}
