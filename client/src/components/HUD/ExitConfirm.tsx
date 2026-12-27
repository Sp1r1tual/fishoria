import { useTranslation } from 'react-i18next';

import type { GamePhaseType } from '@/common/types';

import { ConfirmChoiceModal } from '@/components/UI/modals/ConfirmChoiceModal/ConfirmChoiceModal';

import { useAppSelector } from '@/hooks/core/useAppStore';

const IN_WATER: GamePhaseType[] = ['casting', 'waiting', 'bite', 'snagged'];

interface IExitConfirmProps {
  onConfirm: () => void;
  onCancel: () => void;
}

export function ExitConfirm({ onConfirm, onCancel }: IExitConfirmProps) {
  const { t } = useTranslation();
  const phase = useAppSelector((s) => s.game.phase);
  const isFishOn = phase === 'reeling';
  const withoutFish = IN_WATER.includes(phase) ? 'cast' : 'menu';

  return (
    <ConfirmChoiceModal
      isOpen
      title={t('hud.exit.title')}
      message={t(`hud.exit.${isFishOn ? 'fish' : withoutFish}`)}
      confirmLabel={t('hud.exit.confirm')}
      cancelLabel={t('hud.exit.stay')}
      confirmButtonVariant={isFishOn ? 'red' : 'green'}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}
