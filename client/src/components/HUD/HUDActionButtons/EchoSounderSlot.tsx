import { useTranslation } from 'react-i18next';

import { ConfirmChoiceModal } from '@/components/UI/modals/ConfirmChoiceModal/ConfirmChoiceModal';
import { HUDSlot } from '../HUDSlot/HUDSlot';

import { useAppSelector } from '@/hooks/core/useAppStore';
import { usePurchase } from '@/hooks/game/usePurchase';

import { findGear } from '@/common/configs/game';

import echoSounderIcon from '@/assets/ui/echo_sounder.webp';

import styles from '@/components/HUD/HUD.module.css';

const ECHO_SOUNDER = findGear('gadget', 'echo_sounder');

interface IEchoSounderSlotProps {
  isOwned: boolean;
  isActive: boolean;
  onToggle: () => void;
}

export function EchoSounderSlot({
  isOwned,
  isActive,
  onToggle,
}: IEchoSounderSlotProps) {
  const { t } = useTranslation();
  const { modal, closeModal, buyGear } = usePurchase();
  const isFishOn = useAppSelector(
    (s) => s.game.phase === 'bite' || s.game.phase === 'reeling',
  );
  const name = t('gear_items.echo_sounder.name');

  return (
    <>
      <HUDSlot
        label={isOwned ? name : `${name}: ${t('shop.buy')}`}
        onClick={
          isOwned
            ? onToggle
            : () => ECHO_SOUNDER && buyGear('gadget', ECHO_SOUNDER)
        }
        isPressed={isOwned ? isActive : undefined}
        isForSale={!isOwned}
        disabled={!isOwned && isFishOn}
      >
        <img
          src={echoSounderIcon}
          className={`${styles['hud__slot-icon']} ${
            isOwned ? '' : styles['hud__slot-icon--missing']
          }`}
          alt=""
        />
      </HUDSlot>

      <ConfirmChoiceModal {...modal} onCancel={closeModal} />
    </>
  );
}
