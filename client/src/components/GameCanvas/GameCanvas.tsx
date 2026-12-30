import { useGameScene } from '@/hooks/game/useGameScene';
import { useAppSelector } from '@/hooks/core/useAppStore';

import { HUDBottom } from '@/components/HUD/HUDBottom';
import { HUDTop } from '@/components/HUD/HUDTop';
import { RudiCoach } from '@/components/Rudi/RudiCoach';
import { SnagMinigame } from '@/components/UI/SnagMinigame/SnagMinigame';
import { CatchSync } from './CatchSync';
import { LakeLoader } from './LakeLoader/LakeLoader';

import styles from './GameCanvas.module.css';

export function GameCanvas() {
  const currentLakeId = useAppSelector((s) => s.game.currentLakeId);

  const {
    containerRef,
    sceneRef,
    isLoading,
    debugActive,
    isEchoSounderActive,
    isSnagActive,
  } = useGameScene({ currentLakeId });

  return (
    <div className={styles['game-canvas__wrapper']}>
      <div className={styles['game-canvas__viewport']}>
        <CatchSync sceneRef={sceneRef} />

        <div
          className={styles['game-canvas__pixi-container']}
          ref={containerRef}
        />

        <LakeLoader
          key={currentLakeId}
          lakeId={currentLakeId}
          isVisible={isLoading}
        />
        <HUDTop
          sceneRef={sceneRef}
          debugActive={debugActive}
          isLoading={isLoading}
        />
        {!isLoading && <RudiCoach sceneRef={sceneRef} />}
      </div>

      <div className={styles['game-canvas__hud-tray']}>
        <HUDBottom
          sceneRef={sceneRef}
          debugActive={debugActive}
          isEchoSounderActive={isEchoSounderActive}
        />
      </div>
      {isSnagActive && (
        <SnagMinigame
          onComplete={(success: boolean) =>
            sceneRef.current?.completeSnag(success)
          }
        />
      )}
    </div>
  );
}
