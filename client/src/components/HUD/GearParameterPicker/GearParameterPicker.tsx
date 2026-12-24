import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import type { GamePhaseType, RetrieveSpeedType } from '@/common/types';

import { Picker } from '../Picker/Picker';

import { useAppDispatch, useAppSelector } from '@/hooks/core/useAppStore';
import { setBaseDepth } from '@/store/slices/gameSlice';
import { usePlayerQuery } from '@/queries/player.queries';

import { GameEvents } from '@/game/engine/GameEvents';
import type { LakeScene } from '@/game/engine/scenes/LakeScene';

import { SHOP_HOOKS, SHOP_RODS, getLakeById } from '@/common/configs/game';

import depthIcon from '@/assets/ui/depth.webp';

const SPEEDS: readonly RetrieveSpeedType[] = ['slow', 'normal', 'fast'];

const DEPTH_STEP_CM = 10;

interface IGearParameterPickerProps {
  sceneRef: React.RefObject<LakeScene | null>;
  phase: GamePhaseType;
}

/** Speed of the retrieve for a spinning rod, depth of the bait for a float. */
export function GearParameterPicker({
  sceneRef,
  phase,
}: IGearParameterPickerProps) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();

  const baseDepth = useAppSelector((s) => s.game.baseDepth);
  const currentLakeId = useAppSelector((s) => s.game.currentLakeId);
  const { data: player } = usePlayerQuery();

  const [currentSpeed, setCurrentSpeed] = useState<RetrieveSpeedType>('normal');

  // The keys 1, 2 and 3 change it too.
  useEffect(() => GameEvents.on('retrieveSpeed', setCurrentSpeed), []);

  const itemIdOf = (uid: string | null | undefined) =>
    player?.gearItems.find((g) => g.uid === uid)?.itemId;

  const rod = SHOP_RODS.find((r) => r.id === itemIdOf(player?.equippedRodUid));
  const hook = SHOP_HOOKS.find(
    (h) => h.id === itemIdOf(player?.equippedHookUid),
  );

  if (rod?.rodCategory === 'spinning') {
    return (
      <Picker
        label={t('hud.retrievalSpeed')}
        size="speed"
        icon={depthIcon}
        badge={t(`hud.speed.${currentSpeed}`)}
        disabled={!['idle', 'waiting', 'reeling'].includes(phase)}
        options={SPEEDS.map((id) => ({ id, label: t(`hud.speed.${id}`) }))}
        activeId={currentSpeed}
        onPick={(speed) => {
          setCurrentSpeed(speed);
          sceneRef.current?.setRetrieveSpeed(speed);
        }}
      />
    );
  }

  // A feeder lies on the bottom: it has no depth to set.
  if (rod?.rodCategory !== 'float' || hook?.rigType === 'feeder') return null;

  const lake = currentLakeId ? getLakeById(currentLakeId) : null;
  const maxDepthCm = Math.floor((lake?.depthMap.maxDepth ?? 3) * 100);
  const depths = Array.from(
    { length: Math.floor(maxDepthCm / DEPTH_STEP_CM) },
    (_, i) => (i + 1) * DEPTH_STEP_CM,
  );

  return (
    <Picker
      label={t('hud.depth')}
      size="depth"
      icon={depthIcon}
      badge={`${baseDepth} ${t('units.cm')}`}
      disabled={phase !== 'idle'}
      options={depths.map((id) => ({ id, label: `${id} ${t('units.cm')}` }))}
      activeId={baseDepth}
      onPick={(depth) => {
        dispatch(setBaseDepth(depth));
        sceneRef.current?.setBaseDepth(depth);
      }}
    />
  );
}
