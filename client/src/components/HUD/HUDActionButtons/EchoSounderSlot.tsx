import { useTranslation } from 'react-i18next';

import { ConfirmChoiceModal } from '@/components/UI/modals/ConfirmChoiceModal/ConfirmChoiceModal';
import { HUDSlot } from '../HUDSlot/HUDSlot';

import { useAppSelector } from '@/hooks/core/useAppStore';
import { useShop } from '@/hooks/game/useShop';

import { SHOP_GADGETS } from '@/common/configs/game';

import coinIcon from '@/assets/ui/coin.webp';
import echoSounderIcon from '@/assets/ui/echo_sounder.webp';

import styles from '@/components/HUD/HUD.module.css';

const ECHO_SOUNDER = SHOP_GADGETS.find(({ id }) => id === 'echo_sounder');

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
  const { modal, closeModal, handleBuyGadget } = useShop();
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
            : () => ECHO_SOUNDER && handleBuyGadget(ECHO_SOUNDER)
        }
        isPressed={isOwned ? isActive : undefined}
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

      <ConfirmChoiceModal
        {...modal}
        coinIcon={coinIcon}
        onCancel={closeModal}
      />
    </>
  );
}
