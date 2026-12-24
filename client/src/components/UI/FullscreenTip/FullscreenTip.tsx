import { useId } from 'react';
import { useTranslation } from 'react-i18next';

import { useDialog } from '@/hooks/ui/useDialog';
import { useIsPortrait } from '@/hooks/ui/useIsPortrait';

import { WoodyButton } from '../buttons/WoodyButton/WoodyButton';
import { BluredOverlay } from '../BluredOverlay/BluredOverlay';

import {
  isIOS,
  isAndroid,
  isMac,
  isWindows,
  isMobile,
} from '@/common/utils/device.util';

import styles from './FullscreenTip.module.css';

interface FullscreenTipProps {
  onClose: () => void;
}

export const FullscreenTip: React.FC<FullscreenTipProps> = ({ onClose }) => {
  const { t } = useTranslation();
  const isPortrait = useIsPortrait();
  const dialogRef = useDialog<HTMLDivElement>(true, onClose);
  const titleId = useId();
  // Not on an iPhone: there the hint is the only way.
  const canEnter = document.fullscreenEnabled;

  const handleEnter = () => {
    document.documentElement
      .requestFullscreen()
      .catch((e: unknown) => console.warn('No full screen:', e));
    onClose();
  };

  const getHintKey = () => {
    if (isWindows) return 'fullscreen.hints.windows';
    if (isMac) return 'fullscreen.hints.mac';
    if (isIOS) return 'fullscreen.hints.ios';
    if (isAndroid) return 'fullscreen.hints.android';
    return 'fullscreen.hints.default';
  };

  const containerClasses = `
    ${styles.container} 
    ${isMobile ? styles.isMobile : ''} 
    ${isPortrait ? styles.isPortrait : styles.isLandscape}
  `.trim();

  return (
    <div className={containerClasses}>
      <BluredOverlay opacity={0.85} blurSize="8px" />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`${styles.modal} dialog-in`}
      >
        <h2 id={titleId} className={styles.title}>
          {t('fullscreen.title')}
        </h2>
        <p className={styles.description}>{t('fullscreen.description')}</p>

        <div className={styles.actions}>
          <div className={`${styles.hint} ${canEnter ? styles.hintLater : ''}`}>
            {t(getHintKey())}
          </div>
          <div className={styles.buttons}>
            <WoodyButton
              variant="brown"
              onClick={onClose}
              label={t(canEnter ? 'fullscreen.later' : 'fullscreen.close')}
            />
            {canEnter && (
              <WoodyButton
                variant="green"
                onClick={handleEnter}
                label={t('fullscreen.enter')}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
