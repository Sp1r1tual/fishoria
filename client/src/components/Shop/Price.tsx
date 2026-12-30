import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Coins } from '../UI/Coins/Coins';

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
    <span className={isShort ? styles['price--short'] : ''}>
      {children ? <Coins>{children}</Coins> : t('shop.starter')}
    </span>
  );
}
