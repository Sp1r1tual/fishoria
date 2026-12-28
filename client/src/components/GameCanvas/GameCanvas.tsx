import { useGameScene } from '@/hooks/game/useGameScene';
import { useAppSelector } from '@/hooks/core/useAppStore';

import { HUD } from '@/components/HUD/HUD';
import { RudiCoach } from '@/components/Rudi/RudiCoach';
import { SnagMinigame } from '@/components/UI/SnagMinigame/SnagMinigame';
import { SceneSync } from './SceneSync';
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
        <SceneSync sceneRef={sceneRef} />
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
        <HUD
          sceneRef={sceneRef}
          topOnly
          debugActive={debugActive}
          isLoading={isLoading}
        />
        {!isLoading && <RudiCoach sceneRef={sceneRef} />}
      </div>

      <div className={styles['game-canvas__hud-tray']}>
        <HUD
          sceneRef={sceneRef}
          bottomOnly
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
