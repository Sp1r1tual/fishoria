import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  useDingSound,
  useAchievementSound,
} from '@/hooks/audio/useSoundEffect';

import type { IToast } from '@/common/types';

import { useAppDispatch } from '@/hooks/core/useAppStore';
import { removeToast } from '@/store/slices/uiSlice';

import styles from './Toast.module.css';

/** How long a toast takes to leave. Same as in Toast.module.css. */
const EXIT_MS = 250;

export function ToastItem({
  id,
  message,
  type,
  duration = 3000,
  imageUrl,
}: IToast) {
  const dispatch = useAppDispatch();
  const { t } = useTranslation();
  const playDing = useDingSound();
  const playAchievement = useAchievementSound();
  const isFirstMount = useRef(true);

  const [isExiting, setIsExiting] = useState(false);

  useEffect(() => {
    if (isFirstMount.current) {
      if (type === 'achievement' || type === 'quest') {
        playAchievement();
      } else {
        playDing();
      }
      isFirstMount.current = false;
    }
  }, [playAchievement, playDing, type]);

  useEffect(() => {
    if (!duration) return;
    const timer = setTimeout(() => {
      setIsExiting(true);
    }, duration);
    return () => clearTimeout(timer);
  }, [duration]);

  // By a timer, not by `transitionend`: a background tab plays no transitions,
  // and the toast would stay for good, unseen but still catching clicks.
  useEffect(() => {
    if (!isExiting) return;
    const timer = setTimeout(() => dispatch(removeToast(id)), EXIT_MS);
    return () => clearTimeout(timer);
  }, [isExiting, dispatch, id]);

  const [imgError, setImgError] = useState(false);

  const typeClass = styles[`toast--${type}`] || styles['toast--info'];

  return (
    <div
      className={`${styles.toast} ${typeClass} ${isExiting ? styles.toastExiting : ''}`}
    >
      <div className={styles.toast__icon} aria-hidden="true">
        {type === 'success' && '✓'}
        {type === 'error' && '⚠️'}
        {type === 'warning' && '⚡'}
        {type === 'info' && 'ⓘ'}
        {type === 'achievement' && (
          <>
            {imageUrl && !imgError ? (
              <img
                src={imageUrl}
                alt=""
                className={styles.toast__achievementImg}
                onError={() => setImgError(true)}
                loading="eager"
                crossOrigin="anonymous"
              />
            ) : (
              '🏆'
            )}
          </>
        )}
        {type === 'quest' && (
          <>
            {imageUrl && !imgError ? (
              <img
                src={imageUrl}
                alt=""
                className={styles.toast__achievementImg}
                onError={() => setImgError(true)}
                loading="eager"
                crossOrigin="anonymous"
              />
            ) : (
              '📋'
            )}
          </>
        )}
      </div>
      <div className={styles.toast__message}>{message}</div>
      <button
        className={styles.toast__close}
        aria-label={t('common.close')}
        onClick={() => setIsExiting(true)}
      >
        ×
      </button>
    </div>
  );
}
