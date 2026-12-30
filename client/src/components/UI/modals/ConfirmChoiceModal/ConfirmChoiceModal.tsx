import { useTranslation } from 'react-i18next';

import { useFormatNumber } from '@/hooks/ui/useFormatNumber';

import { WoodyButton } from '../../buttons/WoodyButton/WoodyButton';
import { Coins } from '../../Coins/Coins';
import { ItemIcon } from '../../ItemIcon/ItemIcon';
import { Modal } from '../Modal/Modal';

import styles from './ConfirmChoiceModal.module.css';

interface IConfirmChoiceModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  points?: string[];
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  icon?: string;
  price?: number;
  refusal?: string;
  isLoading?: boolean;
  confirmButtonVariant?: 'green' | 'brown' | 'red';
}

export function ConfirmChoiceModal({
  isOpen,
  title,
  message,
  points,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  icon,
  price,
  refusal,
  isLoading = false,
  confirmButtonVariant = 'green',
}: IConfirmChoiceModalProps) {
  const { t } = useTranslation();
  const formatNumber = useFormatNumber();

  return (
    <Modal
      isOpen={isOpen}
      onClose={isLoading ? undefined : onCancel}
      title={title}
      maxWidth="460px"
      showCloseButton
      isOnTop
    >
      <div className={styles.content}>
        {icon && (
          <div className={`panel-stage ${styles.picture}`}>
            <ItemIcon icon={icon} className={styles.image} />
          </div>
        )}
        <p className={styles.message}>{message}</p>
        {points && (
          <ul className={styles.points}>
            {points.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        )}

        {price !== undefined && (
          <div className={styles.price}>
            {t('shop.totalCost')}{' '}
            <Coins className={styles.sum}>{formatNumber(price)}</Coins>
          </div>
        )}
        {refusal && <p className={styles.refusal}>{refusal}</p>}

        <div className={styles.actions}>
          <WoodyButton
            variant="brown"
            disabled={isLoading}
            onClick={onCancel}
            label={cancelLabel || t('nav.back')}
          />
          <WoodyButton
            variant={confirmButtonVariant}
            disabled={isLoading || !!refusal}
            onClick={onConfirm}
            label={confirmLabel || t('shop.buy')}
          />
        </div>
      </div>
    </Modal>
  );
}
