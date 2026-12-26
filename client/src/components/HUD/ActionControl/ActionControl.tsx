import React, { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { useAppSelector } from '@/hooks/core/useAppStore';

import type { LakeScene } from '@/game/engine/scenes/LakeScene';
import { GameEvents } from '@/game/engine/GameEvents';

import reelIcon from '@/assets/ui/reel.webp';
import extractIcon from '@/assets/ui/extract.webp';

import styles from './ActionControl.module.css';

interface IActionControlProps {
  sceneRef: React.RefObject<LakeScene | null>;
  isSpinningRod: boolean;
}

export const ActionControl = React.memo(function ActionControl({
  sceneRef,
  isSpinningRod,
}: IActionControlProps) {
  const { t } = useTranslation();
  const reelBtnRef = useRef<HTMLDivElement>(null);
  const phase = useAppSelector((s) => s.game.phase);

  useEffect(() => {
    let lastDrawnTension = -1;

    const updateReelBtn = (tension: number) => {
      const isFight = phase === 'reeling';
      if (isFight && Math.abs(tension - lastDrawnTension) < 0.02) return;
      lastDrawnTension = tension;

      const style = reelBtnRef.current?.style;
      if (!style) return;

      const color =
        tension < 0.4 ? '#4ade80' : tension < 0.7 ? '#fbbf24' : '#ef4444';
      style.backgroundColor = isFight ? color : 'white';
      style.borderColor = isFight ? color : '#6b4d32';
      style.boxShadow = isFight
        ? `0 0 ${10 + tension * 10}px ${color}`
        : phase === 'bite'
          ? '0 0 15px rgba(0, 0, 0, 0.2)'
          : 'none';
    };

    updateReelBtn(0);
    return GameEvents.on('tension', ({ value }) => updateReelBtn(value));
  }, [phase]);

  const handleReel = (on: boolean) => sceneRef.current?.setPlayerReeling(on);
  const handleCancelCast = () => sceneRef.current?.resetCast();

  const handlePress = () => {
    const scene = sceneRef.current;
    if (!scene) return;
    // Not `phase`: the picture is late, and a quick strike would be lost.
    const phaseNow = scene.getPhase();
    const isRetrieve = phaseNow === 'waiting' && isSpinningRod;

    if (phaseNow === 'bite' || (phaseNow === 'waiting' && !isSpinningRod)) {
      scene.hookFishExternal();
    }
    if (phaseNow === 'bite' || phaseNow === 'reeling' || isRetrieve) {
      scene.setPlayerReeling(true);
    }
  };

  const isLineOut =
    phase === 'waiting' || phase === 'bite' || phase === 'reeling';

  return (
    <>
      <div className={styles['action__slot']}>
        <div
          ref={reelBtnRef}
          role="button"
          aria-label={t('hud.reel')}
          className={[
            styles['action__slot-circle'],
            styles['action__reel-btn'],
            phase === 'reeling' ? styles['action__reel-btn--active'] : '',
            phase === 'bite' ? styles['action__reel-btn--pulse'] : '',
          ]
            .filter(Boolean)
            .join(' ')}
          onPointerDown={(e) => {
            if (e.pointerType === 'mouse' && e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            handlePress();
          }}
          onPointerUp={() => handleReel(false)}
          onPointerCancel={() => handleReel(false)}
          onLostPointerCapture={() => handleReel(false)}
          onContextMenu={(e) => e.preventDefault()}
        >
          <img
            src={reelIcon}
            alt=""
            className={[
              styles['action__reel-icon'],
              styles['action__slot-icon'],
            ].join(' ')}
          />
        </div>
      </div>

      <div
        className={[
          styles['action__extract-container'],
          isLineOut ? styles['action__extract-container--visible'] : '',
        ].join(' ')}
      >
        <div className={styles['action__slot']}>
          <button
            type="button"
            className={styles['action__slot-circle']}
            onClick={handleCancelCast}
            disabled={!isLineOut}
            title={t('hud.extract')}
            aria-label={t('hud.extract')}
          >
            <img
              src={extractIcon}
              alt=""
              className={styles['action__slot-icon']}
            />
          </button>
        </div>
      </div>
    </>
  );
});
