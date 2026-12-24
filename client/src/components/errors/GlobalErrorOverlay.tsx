import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  isChunkLoadError,
  reloadForNewVersion,
} from '@/common/utils/chunk-error.util';

import styles from './GlobalErrorOverlay.module.css';

interface IRuntimeError {
  id: string;
  message: string;
  stack?: string;
  timestamp: string;
}

/** An error in the game loop comes sixty times a second. */
const MAX_ERRORS = 3;

/** The browser only postponed a resize notification: nothing is broken. */
const isHarmless = (message: string) =>
  message.startsWith('ResizeObserver loop');

const getErrorId = () => {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID();
  }
  return `runtime-error-${Date.now()}`;
};

export const GlobalErrorOverlay = () => {
  const { t } = useTranslation();
  const [errors, setErrors] = useState<IRuntimeError[]>([]);

  const pushError = (message: string, stack?: string) => {
    if (isHarmless(message)) return;
    setErrors((current) =>
      current.some((e) => e.message === message)
        ? current
        : [
            ...current,
            {
              id: getErrorId(),
              message,
              stack,
              timestamp: new Date().toLocaleTimeString(),
            },
          ].slice(-MAX_ERRORS),
    );
  };

  const removeError = (id: string) => {
    setErrors((current) => current.filter((e) => e.id !== id));
  };

  useEffect(() => {
    const handleWindowError = (
      message: string | Event,
      _url?: string,
      _lineNo?: number,
      _columnNo?: number,
      error?: Error | null,
    ) => {
      const text = typeof message === 'string' ? message : 'Unknown error';

      if (isChunkLoadError(text) && reloadForNewVersion()) return false;

      pushError(text, error?.stack);
      return false;
    };

    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason;
      const message =
        typeof reason === 'string'
          ? reason
          : reason?.message || 'Promise Rejection';

      if (isChunkLoadError(message) && reloadForNewVersion()) return;

      const stack = reason instanceof Error ? reason.stack : undefined;
      pushError(message, stack);
    };

    window.onerror = handleWindowError;
    window.addEventListener('unhandledrejection', handleUnhandledRejection);

    return () => {
      window.onerror = null;
      window.removeEventListener(
        'unhandledrejection',
        handleUnhandledRejection,
      );
    };
  }, []);

  if (errors.length === 0) return null;

  // Players get one plain message; the details are in the browser console.
  if (!import.meta.env.DEV) {
    return (
      <div className={styles.overlay} role="alert" aria-live="assertive">
        <div className={styles.messageBox}>
          <div className={styles.messageHeader}>
            <strong>{t('errorPage.title')}</strong>
            <button
              onClick={() => setErrors([])}
              className={styles.closeButton}
              aria-label={t('nav.close')}
            >
              ✕
            </button>
          </div>
          <div className={styles.messageText}>{t('errorPage.runtimeHint')}</div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.overlay} role="alert" aria-live="assertive">
      <div className={styles.overlayHeader}>
        <strong>Runtime errors</strong>
      </div>

      {errors.map((error) => (
        <div key={error.id} className={styles.messageBox}>
          <div className={styles.messageHeader}>
            <strong>Runtime error:</strong>
            <span className={styles.timestamp}>{error.timestamp}</span>
            <button
              onClick={() => removeError(error.id)}
              className={styles.closeButton}
              aria-label={t('nav.close')}
            >
              ✕
            </button>
          </div>
          <div className={styles.messageText}>{error.message}</div>
          {error.stack && (
            <pre className={styles.stackTrace}>{error.stack}</pre>
          )}
        </div>
      ))}
    </div>
  );
};
