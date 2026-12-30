import { useTranslation } from 'react-i18next';

import { DebugLegend } from '@/components/UI/DebugLegend/DebugLegend';
import { ActionControl } from './ActionControl/ActionControl';
import { HUDActionButtons } from './HUDActionButtons/HUDActionButtons';
import { HUDLayer } from './HUDLayer';
import { LureDepthIndicator } from './LureDepthIndicator/LureDepthIndicator';
import { OverloadOverlay } from './OverloadOverlay/OverloadOverlay';
import { TensionIndicator } from './TensionIndicator/TensionIndicator';

import { useAppSelector } from '@/hooks/core/useAppStore';
import { usePlayerQuery } from '@/queries/player.queries';
import { selectIsModerator } from '@/store/slices/authSlice';

import type { LakeScene } from '@/game/engine/scenes/LakeScene';

import { getLakeById } from '@/common/configs/game';
import { isTackleReady, resolveEquippedGear } from '@/common/utils/gear.util';

import styles from './HUD.module.css';

interface IHUDBottomProps {
  sceneRef: React.RefObject<LakeScene | null>;
  debugActive?: boolean;
  isEchoSounderActive?: boolean;
}

export function HUDBottom({
  sceneRef,
  debugActive = false,
  isEchoSounderActive = false,
}: IHUDBottomProps) {
  const { t } = useTranslation();
  const { data: player } = usePlayerQuery();
  const isModerator = useAppSelector(selectIsModerator);
  const lake = getLakeById(useAppSelector((s) => s.game.currentLakeId));

  const gear = player && resolveEquippedGear(player);
  const isSpinningRod = gear?.rod?.rodCategory === 'spinning';

  return (
    <HUDLayer className={styles['hud--bottom']}>
      <div className={styles['hud__bottom-bar']}>
        <HUDActionButtons
          sceneRef={sceneRef}
          isSpinningRod={isSpinningRod}
          needsAttention={!gear || !isTackleReady(gear)}
          hasEchoSounder={player?.hasEchoSounder ?? false}
          isEchoSounderActive={isEchoSounderActive}
          onToggleEchoSounder={() => sceneRef.current?.toggleEchoSounder()}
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

      <LureDepthIndicator />
      <OverloadOverlay />

      {(debugActive || isEchoSounderActive) && lake && (
        <div className={styles['hud__legend-container']}>
          <DebugLegend
            minDepth={lake.depthMap.minDepth}
            maxDepth={lake.depthMap.maxDepth}
          />
        </div>
      )}
    </HUDLayer>
  );
}
