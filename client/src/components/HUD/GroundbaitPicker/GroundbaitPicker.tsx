import { useTranslation } from 'react-i18next';

import type { GamePhaseType } from '@/common/types';

import { Picker } from '../Picker/Picker';

import { usePlayerQuery } from '@/queries/player.queries';
import { useEquipMutation } from '@/queries/inventory.queries';

import { GROUNDBAITS, GROUNDBAIT_IDS } from '@/common/configs/game';

/** Any of them: a mix as such. */
const EMPTY_ICON = GROUNDBAITS.vanillin.icon;

interface IGroundbaitPickerProps {
  phase: GamePhaseType;
}

/** Picks the mix to throw next; the throw itself is in LakeInfo. */
export function GroundbaitPicker({ phase }: IGroundbaitPickerProps) {
  const { t } = useTranslation();
  const { data: player } = usePlayerQuery();
  const equipMutation = useEquipMutation();

  const activeGroundbait = player?.activeGroundbait || 'none';

  const countOf = (id: string) =>
    player?.consumables.find(
      (c) => c.itemType === 'groundbait' && c.itemId === id,
    )?.quantity ?? 0;

  const activeCount = countOf(activeGroundbait);

  return (
    <Picker
      label={t('hud.groundbait')}
      size="items"
      icon={activeCount > 0 ? GROUNDBAITS[activeGroundbait]?.icon : undefined}
      emptyIcon={EMPTY_ICON}
      badge={activeCount > 0 ? activeCount : undefined}
      disabled={phase !== 'idle'}
      options={GROUNDBAIT_IDS.filter((id) => countOf(id) > 0).map((id) => ({
        id,
        label: `${t(`groundbaits.${id}.name`)} (${countOf(id)})`,
        icon: GROUNDBAITS[id].icon,
      }))}
      activeId={activeGroundbait}
      onPick={(id) =>
        equipMutation.mutate({ targetType: 'groundbait', targetId: id })
      }
    />
  );
}
