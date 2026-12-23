import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { unlockAudio } from '@/hooks/audio/useGameAudio';

import { preloadGameAssets } from '@/common/preloader/preloadGameAssets';
import { alignLoaderAnimations } from '@/common/utils/initial-loader.util';

import { WoodyButton } from '../buttons/WoodyButton/WoodyButton';
import { Spinner } from '../Spinner/Spinner';

import mainBg from '@/assets/ui/main_menu_background.webp';

import styles from './PreloaderScreen.module.css';

interface IPreloaderScreenProps {
  onComplete: () => void;
  error?: boolean;
  onRetry?: () => void;
  isLeaving?: boolean;
}

/**
 * Continues the loader of index.html: the same place, look and loader-*
 * classes (their styles are there), but with real progress.
 */
export function PreloaderScreen({
  onComplete,
  error = false,
  onRetry,
  isLeaving = false,
}: IPreloaderScreenProps) {
  const { t } = useTranslation();

  const screenRef = useRef<HTMLDivElement>(null);
  const [percent, setPercent] = useState(0);
  // The button is pressed, but the profile may still be on its way.
  const [isEntering, setIsEntering] = useState(false);
  const [isViewReady, setIsViewReady] = useState(false);

  const isComplete = percent === 100;

  useLayoutEffect(() => {
    if (screenRef.current) alignLoaderAnimations(screenRef.current);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void preloadGameAssets(setPercent, controller.signal);
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (isLeaving) return;

    document.body.style.overflow = 'hidden';
    document.body.style.touchAction = 'none';

    return () => {
      document.body.style.overflow = '';
      document.body.style.touchAction = '';
    };
  }, [isLeaving]);

  const handleStart = () => {
    unlockAudio();
    setIsEntering(true);
    // Lets the click be heard.
    setTimeout(onComplete, 200);
  };

  const renderFoot = () => {
    if (error) {
      return (
        <div className={styles.message} role="alert">
          <p className={styles.errorText}>{t('common.serverUnavailable')}</p>
          <WoodyButton
            variant="brown"
            size="md"
            onClick={onRetry}
            label={t('common.retry')}
          />
        </div>
      );
    }

    if (isEntering) {
      return (
        <div className={`${styles.message} ${styles.entering}`}>
          <Spinner size="md" />
        </div>
      );
    }

    if (isComplete) {
      return (
        <div className={styles.message}>
          <WoodyButton
            variant="green"
            size="lg"
            className={styles.startButton}
            onClick={handleStart}
            label={t('preloader.clickToStart')}
          />
        </div>
      );
    }

    return (
      <div className={styles.status}>
        <span>{t('preloader.loading')}</span>
        <span className={styles.percent}>{percent}%</span>
      </div>
    );
  };

  return (
    <div
      ref={screenRef}
      className={`loader-screen ${styles.screen} ${
        isLeaving ? styles.leaving : ''
      }`}
      inert={isLeaving}
    >
      {/* The menu's own view: it comes out of the dark as the loading goes. */}
      <img
        src={mainBg}
        alt=""
        className={styles.view}
        style={{ opacity: isViewReady ? 0.25 + (percent / 100) * 0.6 : 0 }}
        onLoad={() => setIsViewReady(true)}
      />

      <div className="loader-content">
        <div className="loader-fish-icon">
          <img src="/images/main_loading.webp" alt="" />
        </div>
        <h1 className="loader-text">Fishoria</h1>
        <p className="loader-author">by Atmosphoria Software</p>

        <div
          className="loader-bar"
          role="progressbar"
          aria-label={t('common.loading')}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
        >
          <div
            className={`loader-bar-fill ${styles.fill}`}
            style={{ transform: `scaleX(${percent / 100})` }}
          />
        </div>

        <div className="loader-foot">{renderFoot()}</div>
      </div>
    </div>
  );
}
