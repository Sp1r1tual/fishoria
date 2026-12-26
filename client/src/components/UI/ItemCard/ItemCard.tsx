import type { HTMLAttributes, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import type { IGearItemDisplay } from '@/common/types';

import { ItemIcon } from '../ItemIcon/ItemIcon';

import styles from './ItemCard.module.css';

interface IItemGridProps {
  children: ReactNode;
  /** Wider cards, for those that have more to hold. */
  isWide?: boolean;
}

export const ItemGrid = ({ children, isWide = false }: IItemGridProps) => (
  <div className={`${styles.grid} ${isWide ? styles.grid_wide : ''}`}>
    {children}
  </div>
);

interface IItemCardProps extends HTMLAttributes<HTMLDivElement> {
  icon?: string;
  name: ReactNode;
  description?: string;
  /** The numbers of the tackle, if it has any. */
  stats?: Pick<IGearItemDisplay, 'maxWeight' | 'speed' | 'quality'>;
  /** Over the picture, in the left and the right corner. */
  badge?: ReactNode;
  corner?: ReactNode;
  /** Right under the name: the price, the wear. */
  children?: ReactNode;
  footer?: ReactNode;
  /** The player uses it now. */
  isActive?: boolean;
  isBroken?: boolean;
}

/** A thing in the shop or in the tackle box. */
export function ItemCard({
  icon,
  name,
  description,
  stats = {},
  badge,
  corner,
  children,
  footer,
  isActive = false,
  isBroken = false,
  className = '',
  ...props
}: IItemCardProps) {
  const { t } = useTranslation();

  const rows = [
    stats.maxWeight !== undefined && [
      t('gear.stats.maxWeight'),
      `${stats.maxWeight} ${t('units.kg')}`,
    ],
    stats.speed !== undefined && [t('gear.stats.speed'), `×${stats.speed}`],
    stats.quality !== undefined && [
      t('gear.stats.quality'),
      `${Math.round(stats.quality * 100)}%`,
    ],
  ].filter((row) => row !== false);

  return (
    <div
      className={`${styles.card} ${isActive ? styles.active : ''} ${
        isBroken ? styles.broken : ''
      } ${className}`}
      {...props}
    >
      <div className={styles.picture}>
        <ItemIcon icon={icon} className={styles.image} />
        {badge && <div className={styles.badge}>{badge}</div>}
        {corner && <div className={styles.corner}>{corner}</div>}
      </div>

      <div className={styles.name}>{name}</div>
      {children}
      {description && <div className={styles.description}>{description}</div>}

      {rows.length > 0 && (
        <div className={styles.stats}>
          {rows.map(([label, value]) => (
            <div key={label} className={styles.stat}>
              {label}
              <span>{value}</span>
            </div>
          ))}
        </div>
      )}

      {footer && <div className={styles.footer}>{footer}</div>}
    </div>
  );
}
