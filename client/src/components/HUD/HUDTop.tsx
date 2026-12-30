import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { WoodyButton } from '@/components/UI/buttons/WoodyButton/WoodyButton';
import { LineIcon } from '@/components/UI/icons/LineIcon';
import { LevelBar } from '@/components/UI/LevelBar/LevelBar';
import { ExitConfirm } from './ExitConfirm';
import { GameChat } from './GameChat/GameChat';
import { HUDLayer } from './HUDLayer';
import { LakeInfo } from './LakeInfo/LakeInfo';

import { useAppSelector } from '@/hooks/core/useAppStore';
import { useExitLake } from '@/hooks/game/useExitLake';
import { selectIsModerator } from '@/store/slices/authSlice';

import type { LakeScene } from '@/game/engine/scenes/LakeScene';

import styles from './HUD.module.css';

const DebugTerminal = lazy(() =>
  import('./DebugTerminal/DebugTerminal').then((m) => ({
    default: m.DebugTerminal,
  })),
);

const DebugReadings = lazy(() =>
  import('./DebugReadings/DebugReadings').then((m) => ({
    default: m.DebugReadings,
  })),
);

interface IHUDTopProps {
  sceneRef: React.RefObject<LakeScene | null>;
  debugActive?: boolean;
  /** Until the lake opens there is only the way out. */
  isLoading?: boolean;
}

export function HUDTop({
  sceneRef,
  debugActive = false,
  isLoading = false,
}: IHUDTopProps) {
  const { t } = useTranslation();
  const isModerator = useAppSelector(selectIsModerator);
  const currentLakeId = useAppSelector((s) => s.game.currentLakeId);
  const onlineMode = useAppSelector((s) => s.settings.onlineMode);
  const exitLake = useExitLake(sceneRef);
  const [isExitAsked, setIsExitAsked] = useState(false);

  const askToExit = isLoading ? exitLake : () => setIsExitAsked(true);
  const askToExitRef = useRef(askToExit);
  useEffect(() => {
    askToExitRef.current = askToExit;
  });

  // An open window or list takes the key first: it closes instead.
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (e.target instanceof HTMLInputElement) e.target.blur();
      else askToExitRef.current();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <HUDLayer
      className={`${styles['hud--top']} ${isLoading ? styles['hud--loading'] : ''}`}
    >
      <div className={styles['hud__top']}>
        {!isLoading && (
          <>
            <div className={styles['hud__top-left']}>
              <LakeInfo sceneRef={sceneRef} />
              {isModerator && debugActive && (
                <Suspense fallback={null}>
                  <DebugReadings sceneRef={sceneRef} />
                </Suspense>
              )}
            </div>

            <div className={styles['hud__top-center']}>
              <LevelBar />
              {isModerator && (
                <Suspense fallback={null}>
                  <DebugTerminal
                    isVisible={debugActive}
                    onClose={() => sceneRef.current?.toggleDebug()}
                  />
                </Suspense>
              )}
            </div>
          </>
        )}

        <div className={styles['hud__top-right']}>
          <div className={styles['hud__top-right-group']}>
            {onlineMode && !isLoading && <GameChat key={currentLakeId} />}

            <div
              className={`${styles['hud__exit-wrapper']} ${
                isLoading ? styles['hud__exit-wrapper--loading'] : ''
              }`}
            >
              <WoodyButton
                id="hud-exit"
                variant="glass"
                size="sm"
                isSquare={true}
                onClick={askToExit}
                title={t('hud.titles.goHome')}
                icon={
                  <LineIcon
                    size={24}
                    strokeWidth={2.5}
                    className={styles['hud__exit-svg']}
                  >
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                    <polyline points="16 17 21 12 16 7" />
                    <line x1="21" x2="9" y1="12" y2="12" />
                  </LineIcon>
                }
              />
            </div>
          </div>
        </div>
      </div>

      {isExitAsked && (
        <ExitConfirm
          onConfirm={exitLake}
          onCancel={() => setIsExitAsked(false)}
        />
      )}
    </HUDLayer>
  );
}
