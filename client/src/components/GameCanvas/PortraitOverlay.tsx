import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { WoodyButton } from '@/components/UI/buttons/WoodyButton/WoodyButton';

import { useAppSelector } from '@/hooks/core/useAppStore';
import { useExitLake } from '@/hooks/game/useExitLake';

import { TimeManager } from '@/game/managers/TimeManager';

import { getLakeById } from '@/common/configs/game';
import { isIOS } from '@/common/utils/device.util';
import { canTurnScreen, turnScreen } from '@/common/utils/orientation.util';

import styles from './GameCanvas.module.css';

export function PortraitOverlay() {
  const { t } = useTranslation();
  const [canTurn, setCanTurn] = useState(canTurnScreen);
  // The scene belongs to GameCanvas, which clears it when the lake is left.
  const exitLake = useExitLake(useRef(null));
  const lake = getLakeById(useAppSelector((s) => s.game.currentLakeId));

  const handleTurn = () => {
    turnScreen().catch((error: unknown) => {
      console.warn('The screen does not turn:', error);
      setCanTurn(false);
    });
  };

  return (
    <div className={styles['game-canvas__portrait-overlay']}>
      {lake && (
        <img
          src={lake.timeOfDayConfig[TimeManager.getTimeOfDay()].thumbnailUrl}
          alt=""
          className={styles['portrait-view']}
        />
      )}
      <div className={styles['rotate-icon']}>
        <svg viewBox="0 0 60 104" aria-hidden="true">
          <rect x="3" y="3" width="54" height="98" rx="11" />
          <path d="M24 11h12" />
        </svg>
      </div>
      <h2>{t('portrait.rotate')}</h2>
      <p>{t('portrait.hint')}</p>
      {!canTurn && <p>{t(isIOS ? 'portrait.lockedIos' : 'portrait.locked')}</p>}

      <div className={styles['portrait-actions']}>
        {canTurn && (
          <WoodyButton
            variant="green"
            onClick={handleTurn}
            label={t('portrait.turn')}
          />
        )}
        <WoodyButton variant="brown" onClick={exitLake} label={t('nav.back')} />
      </div>
    </div>
  );
}
