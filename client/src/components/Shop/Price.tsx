import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import coinIcon from '@/assets/ui/coin.webp';

import styles from './Shop.module.css';

interface IPriceProps {
  /** The player has less money than it costs. */
  isShort: boolean;
  /** Nothing for what is given away at the start. */
  children: ReactNode;
}

export function Price({ isShort, children }: IPriceProps) {
  const { t } = useTranslation();

  return (
    <span
      className={`${styles.price} ${isShort ? styles['price--short'] : ''}`}
    >
      {children ? (
        <>
          <img src={coinIcon} alt="" />
          {children}
        </>
      ) : (
        t('shop.starter')
      )}
    </span>
  );
}
