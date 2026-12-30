import type { ReactNode } from 'react';

import coinIcon from '@/assets/ui/coin.webp';

import styles from './Coins.module.css';

interface ICoinsProps {
  /** The sum, as it is written. */
  children: ReactNode;
  /** What the sum is, where nothing beside it tells. */
  alt?: string;
  title?: string;
  className?: string;
}

export const Coins = ({
  children,
  alt = '',
  title,
  className = '',
}: ICoinsProps) => (
  <span className={`${styles.coins} ${className}`} title={title}>
    <img src={coinIcon} alt={alt} />
    {children}
  </span>
);
