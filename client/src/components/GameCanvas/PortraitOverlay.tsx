import { useRef, useState } from 'react';

import { WoodyButton } from '@/components/UI/buttons/WoodyButton/WoodyButton';

import { useExitLake } from '@/hooks/game/useExitLake';

import { isIOS } from '@/common/utils/device.util';
import { canTurnScreen, turnScreen } from '@/common/utils/orientation.util';

import cellphoneIcon from '@/assets/ui/cellphone.webp';

import styles from './GameCanvas.module.css';

export function PortraitOverlay({ t }: { t: (key: string) => string }) {
  const [canTurn, setCanTurn] = useState(canTurnScreen);
  // The scene belongs to GameCanvas, which clears it when the lake is left.
  const exitLake = useExitLake(useRef(null));

  const handleTurn = () => {
    turnScreen().catch((error: unknown) => {
      console.warn('The screen does not turn:', error);
      setCanTurn(false);
    });
  };

  return (
    <div className={styles['game-canvas__portrait-overlay']}>
      <div className={styles['rotate-icon']}>
        <img src={cellphoneIcon} alt="" className={styles['rotate-icon-img']} />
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
