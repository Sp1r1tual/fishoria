import { useTranslation } from 'react-i18next';

import { useFormatNumber } from '@/hooks/ui/useFormatNumber';

import { WoodyButton } from '../../buttons/WoodyButton/WoodyButton';
import { ItemIcon } from '../../ItemIcon/ItemIcon';
import { Modal } from '../Modal/Modal';

import styles from './ConfirmChoiceModal.module.css';

interface IConfirmChoiceModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  icon?: string;
  price?: number;
  coinIcon?: string;
  isLoading?: boolean;
  confirmButtonVariant?: 'green' | 'brown' | 'red';
}

export function ConfirmChoiceModal({
  isOpen,
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  icon,
  price,
  coinIcon,
  isLoading = false,
  confirmButtonVariant = 'green',
}: IConfirmChoiceModalProps) {
  const { t } = useTranslation();
  const formatNumber = useFormatNumber();

  return (
    <Modal
      isOpen={isOpen}
      // The answer is on its way: too late to change it.
      onClose={isLoading ? undefined : onCancel}
      title={title}
      maxWidth="460px"
      showCloseButton
      isOnTop
    >
      <div className={styles.content}>
        {icon && (
          <div className={styles.picture}>
            <ItemIcon icon={icon} className={styles.image} />
          </div>
        )}
        <p className={styles.message}>{message}</p>

        {price !== undefined && coinIcon && (
          <div className={styles.price}>
            {t('shop.totalCost')} <img src={coinIcon} alt="" />
            <strong>{formatNumber(price)}</strong>
          </div>
        )}

        <div className={styles.actions}>
          <WoodyButton
            variant="brown"
            disabled={isLoading}
            onClick={onCancel}
            label={cancelLabel || t('nav.back')}
          />
          <WoodyButton
            variant={confirmButtonVariant}
            disabled={isLoading}
            onClick={onConfirm}
            label={confirmLabel || t('shop.buy')}
          />
        </div>
      </div>
    </Modal>
  );
}
