import { useTranslation } from 'react-i18next';

import type { BaitTypeType, GamePhaseType } from '@/common/types';

import { Picker } from '../Picker/Picker';

import { usePlayerQuery } from '@/queries/player.queries';
import { useEquipMutation } from '@/queries/inventory.queries';

import type { LakeScene } from '@/game/engine/scenes/LakeScene';
import { BAITS, findGear, SHOP_HOOKS } from '@/common/configs/game';
import { countBaits, getBaitName, isLure } from '@/common/utils/bait.util';

interface IBaitPickerProps {
  sceneRef: React.RefObject<LakeScene | null>;
  phase: GamePhaseType;
  isSpinningRod: boolean;
}

export function BaitPicker({
  sceneRef,
  phase,
  isSpinningRod,
}: IBaitPickerProps) {
  const { t } = useTranslation();
  const { data: player } = usePlayerQuery();
  const equipMutation = useEquipMutation();

  const activeBait = player?.activeBait || 'worm';
  const isLureActive = isLure(activeBait);

  const { baitCounts } = countBaits(player?.consumables);
  const countLure = (id: string) =>
    player?.gearItems.filter((g) => g.itemId === id).length ?? 0;

  const hookItemId = player?.gearItems.find(
    (g) => g.uid === player.equippedHookUid,
  )?.itemId;
  const currentHook = findGear('hook', hookItemId);
  const current = isLureActive
    ? currentHook
    : (BAITS[activeBait] ?? currentHook);

  const activeCount = isLureActive
    ? countLure(activeBait)
    : (baitCounts[activeBait] ?? 0);
  const isReady = activeCount > 0 && !!current;
  const isWrongForRod = isSpinningRod !== isLureActive;

  const options = isSpinningRod
    ? SHOP_HOOKS.filter(
        (h) => h.rigType === 'spinning' && countLure(h.id) > 0,
      ).map((h) => ({
        id: h.id,
        label: `${getBaitName(t, h.id)} (${countLure(h.id)})`,
        icon: h.icon,
      }))
    : Object.values(BAITS)
        .filter(({ id }) => baitCounts[id] > 0)
        .map(({ id, icon }) => ({
          id,
          label: `${getBaitName(t, id)} (${baitCounts[id]})`,
          icon,
        }));

  const handlePick = (id: string) => {
    const bait = id as BaitTypeType;

    if (isSpinningRod) {
      const lure = player?.gearItems.find((g) => g.itemId === id);
      if (!lure) return;
      equipMutation.mutate({
        equips: [
          { targetType: 'hook', uid: lure.uid },
          { targetType: 'bait', targetId: bait },
        ],
      });
    } else {
      equipMutation.mutate({ targetType: 'bait', targetId: bait });
    }

    sceneRef.current?.setActiveBait(bait, true);
  };

  return (
    <Picker
      label={t(isSpinningRod ? 'hud.lure' : 'hud.bait')}
      size="items"
      icon={isReady ? current.icon : undefined}
      badge={isReady ? activeCount : undefined}
      attention={!isReady || isWrongForRod}
      disabled={phase !== 'idle'}
      options={options}
      activeId={activeBait}
      onPick={handlePick}
    />
  );
}
