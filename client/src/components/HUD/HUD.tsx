import { useTranslation } from 'react-i18next';
import {
  lazy,
  Suspense,
  useState,
  useEffect,
  useCallback,
  useRef,
} from 'react';

import type { IOwnedGearItem } from '@/common/types';

import { WoodyButton } from '@/components/UI/buttons/WoodyButton/WoodyButton';
import { LakeInfo } from './LakeInfo/LakeInfo';
import { TensionIndicator } from './TensionIndicator/TensionIndicator';
import { LureDepthIndicator } from './LureDepthIndicator/LureDepthIndicator';
import { ActionControl } from './ActionControl/ActionControl';
import { HUDActionButtons } from './HUDActionButtons/HUDActionButtons';
import { LevelBar } from '@/components/UI/LevelBar/LevelBar';
import { DebugLegend } from '@/components/UI/DebugLegend/DebugLegend';
import { OverloadOverlay } from './OverloadOverlay/OverloadOverlay';
import { GameChat } from './GameChat/GameChat';
import { ExitConfirm } from './ExitConfirm';

import { useAppSelector } from '@/hooks/core/useAppStore';
import { useExitLake } from '@/hooks/game/useExitLake';
import { usePlayerQuery } from '@/queries/player.queries';
import { selectIsModerator } from '@/store/slices/authSlice';

import { GameEvents } from '@/game/engine/GameEvents';
import { TimeManager } from '@/game/managers/TimeManager';
import type { LakeScene } from '@/game/engine/scenes/LakeScene';

import { getLakeById } from '@/common/configs/game';
import { SHOP_HOOKS, SHOP_RODS } from '@/common/configs/game';
import { TIME_SYSTEM } from '@/common/configs/game/system.config';

import { LineIcon } from '../UI/icons/LineIcon';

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

interface IHUDProps {
  sceneRef: React.RefObject<LakeScene | null>;
  topOnly?: boolean;
  bottomOnly?: boolean;
  debugActive?: boolean;
  isEchoSounderActive?: boolean;
  isLoading?: boolean;
}

export function HUD({
  sceneRef,
  topOnly = false,
  bottomOnly = false,
  debugActive = false,
  isEchoSounderActive = false,
  isLoading = false,
}: IHUDProps) {
  const { t } = useTranslation();
  const { data: player } = usePlayerQuery();

  const isModerator = useAppSelector(selectIsModerator);
  const currentLakeId = useAppSelector((s) => s.game.currentLakeId);

  const rodInstance = player?.gearItems.find(
    (g: IOwnedGearItem) => g.uid === player.equippedRodUid,
  );

  const rodConfig = rodInstance
    ? SHOP_RODS.find((r) => r.id === rodInstance.itemId)
    : null;

  const reelInstance = player?.gearItems.find(
    (g: IOwnedGearItem) => g.uid === player.equippedReelUid,
  );

  const lineInstance = player?.gearItems.find(
    (g: IOwnedGearItem) => g.uid === player.equippedLineUid,
  );

  const hookInstance = player?.gearItems.find(
    (g: IOwnedGearItem) => g.uid === player.equippedHookUid,
  );

  const hookConfig = hookInstance
    ? SHOP_HOOKS.find((h) => h.id === hookInstance.itemId)
    : null;

  const playerRodIsBroken = rodInstance?.condition === 0;
  const playerRodCategory = rodConfig?.rodCategory;
  const playerReelIsBroken = reelInstance?.condition === 0;

  const hasRod = !!rodInstance;
  const hasReel = !!reelInstance;
  const hasLine = !!lineInstance;
  const hasHook = !!hookInstance;

  const hasEchoSounder = player?.hasEchoSounder ?? false;
  const hookRigType = hookConfig?.rigType;

  const curLake = currentLakeId ? getLakeById(currentLakeId) : null;

  const exitLake = useExitLake(sceneRef);

  const [isExitAsked, setIsExitAsked] = useState(false);

  /** A lake that is still loading has nothing to lose. */
  const askToExit = isLoading ? exitLake : () => setIsExitAsked(true);
  const askToExitRef = useRef(askToExit);
  useEffect(() => {
    askToExitRef.current = askToExit;
  });

  // An open window or list takes the key first: it closes instead.
  useEffect(() => {
    if (bottomOnly) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (e.target instanceof HTMLInputElement) e.target.blur();
      else askToExitRef.current();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [bottomOnly]);

  const handleToggleEchoSounder = useCallback(() => {
    sceneRef.current?.toggleEchoSounder();
  }, [sceneRef]);

  const isGearBroken = playerRodIsBroken || playerReelIsBroken;
  const isGearMissing = !hasRod || !hasReel || !hasLine || !hasHook;
  const isSpinningRod = playerRodCategory === 'spinning';
  const isGearMismatch =
    hasRod &&
    hasHook &&
    ((isSpinningRod && hookRigType !== 'spinning') ||
      (!isSpinningRod && hookRigType === 'spinning'));

  const needsAttention = isGearBroken || isGearMissing || isGearMismatch;

  const showTop = !bottomOnly;
  const showBottom = !topOnly;

  const [isNight, setIsNight] = useState(false);

  const onlineMode = useAppSelector((s) => s.settings.onlineMode);

  useEffect(() => {
    const updateTime = () => {
      const now = TimeManager.getTime('game');
      const hour = now.getUTCHours();
      setIsNight(
        hour >= TIME_SYSTEM.nightStart || hour < TIME_SYSTEM.morningStart,
      );
    };

    updateTime();
    const unsub = GameEvents.on('timeUpdate', updateTime);
    return () => unsub();
  }, []);

  const hudClass = [
    styles.hud,
    topOnly ? styles['hud--top-only'] : '',
    bottomOnly ? styles['hud--bottom-only'] : '',
    isNight ? styles['hud--night'] : '',
    isLoading ? styles['hud--loading'] : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={hudClass}>
      {showTop && (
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
      )}

      {isExitAsked && (
        <ExitConfirm
          onConfirm={exitLake}
          onCancel={() => setIsExitAsked(false)}
        />
      )}

      {showBottom && (
        <div className={styles['hud__bottom-bar']}>
          <HUDActionButtons
            sceneRef={sceneRef}
            isSpinningRod={isSpinningRod}
            needsAttention={needsAttention}
            hasEchoSounder={hasEchoSounder}
            isEchoSounderActive={isEchoSounderActive}
            onToggleEchoSounder={handleToggleEchoSounder}
          />

          <TensionIndicator />

          <ActionControl sceneRef={sceneRef} isSpinningRod={isSpinningRod} />

          {isModerator && (
            <button
              type="button"
              className={`${styles['hud__debug-btn']} ${debugActive ? styles['hud__debug-btn--active'] : ''}`}
              aria-pressed={debugActive}
              onClick={() => sceneRef.current?.toggleDebug()}
              title={t('debug.title')}
              aria-label={t('debug.title')}
            >
              &lt;/&gt;
            </button>
          )}
        </div>
      )}

      {showBottom && (
        <>
          <LureDepthIndicator />
          <OverloadOverlay />
        </>
      )}

      {showBottom && (debugActive || isEchoSounderActive) && curLake && (
        <div className={styles['hud__legend-container']}>
          <DebugLegend
            minDepth={curLake.depthMap.minDepth}
            maxDepth={curLake.depthMap.maxDepth}
          />
        </div>
      )}
    </div>
  );
}
