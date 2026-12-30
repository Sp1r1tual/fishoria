import { useTranslation } from 'react-i18next';

import { Coins } from '../Coins/Coins';
import { CircleButton } from '../buttons/CircleButton/CircleButton';
import { PlusIcon } from '../icons/PlusIcon';

import { useAppDispatch } from '@/hooks/core/useAppStore';
import { useFormatNumber } from '@/hooks/ui/useFormatNumber';
import { addToast } from '@/store/slices/uiSlice';

import styles from './Balance.module.css';

interface IBalanceProps {
  money: number;
  className?: string;
}

/** The coins of the player and the button to get more of them. */
export function Balance({ money, className = '' }: IBalanceProps) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const formatNumber = useFormatNumber();

  // There is nothing behind the button yet.
  const handleTopUp = () =>
    dispatch(addToast({ type: 'info', message: t('balance.notReady') }));

  return (
    <div className={`${styles.balance} ${className}`}>
      <Coins className={styles.sum} alt={t('shop.yourBalance')}>
        {formatNumber(money)}
      </Coins>
      <CircleButton
        variant="green"
        size="sm"
        icon={<PlusIcon />}
        title={t('balance.topUp')}
        onClick={handleTopUp}
      />
    </div>
  );
}
