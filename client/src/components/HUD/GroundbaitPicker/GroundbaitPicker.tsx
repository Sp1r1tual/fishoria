import { useTranslation } from 'react-i18next';

import type { GamePhaseType } from '@/common/types';

import { Picker } from '../Picker/Picker';

import { usePlayerQuery } from '@/queries/player.queries';
import { useEquipMutation } from '@/queries/inventory.queries';

import { GROUNDBAITS } from '@/common/configs/game';
import { countBaits } from '@/common/utils/bait.util';

const EMPTY_ICON = GROUNDBAITS.vanillin.icon;

interface IGroundbaitPickerProps {
  phase: GamePhaseType;
}

export function GroundbaitPicker({ phase }: IGroundbaitPickerProps) {
  const { t } = useTranslation();
  const { data: player } = usePlayerQuery();
  const equipMutation = useEquipMutation();

  const activeGroundbait = player?.activeGroundbait || 'none';

  const { groundbaitCounts } = countBaits(player?.consumables);
  const activeCount = groundbaitCounts[activeGroundbait] ?? 0;

  return (
    <Picker
      label={t('hud.groundbait')}
      size="items"
      icon={activeCount > 0 ? GROUNDBAITS[activeGroundbait]?.icon : undefined}
      emptyIcon={EMPTY_ICON}
      badge={activeCount > 0 ? activeCount : undefined}
      disabled={phase !== 'idle'}
      options={Object.values(GROUNDBAITS)
        .filter(({ id }) => groundbaitCounts[id] > 0)
        .map(({ id, icon }) => ({
          id,
          label: `${t(`groundbaits.${id}.name`)} (${groundbaitCounts[id]})`,
          icon,
        }))}
      activeId={activeGroundbait}
      onPick={(id) =>
        equipMutation.mutate({ targetType: 'groundbait', targetId: id })
      }
    />
  );
}
