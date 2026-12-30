import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import type { GearTypeType, IGearItemDisplay } from '@/common/types';
import { formatDecimal } from '@/common/utils/number.util';

import { WoodenTag } from '../Cabin/Cabin';
import { ItemIcon } from '../ItemIcon/ItemIcon';

import { hyphenate, hyphenateName } from '@/common/utils/hyphenate.util';

import styles from './ItemCard.module.css';

/** Everything else stands on the shelf. */
const PLACES: Partial<Record<GearTypeType, string>> = {
  rod: styles.hanging,
  reel: styles.small,
  line: styles.small,
  hook: styles.cork,
  bait: styles.plate,
};

interface IItemGridProps {
  type: GearTypeType;
  children: ReactNode;
  isWide?: boolean;
  /** Without descriptions on phones: the player already has the things. */
  isBrief?: boolean;
}

export const ItemGrid = ({
  type,
  children,
  isWide = false,
  isBrief = false,
}: IItemGridProps) => (
  <div
    className={`${styles.grid} ${isWide ? styles.grid_wide : ''} ${
      isBrief ? styles.brief : ''
    } ${PLACES[type] ?? ''}`}
  >
    {children}
  </div>
);

interface IItemCardProps extends HTMLAttributes<HTMLDivElement> {
  icon?: string;
  name: ReactNode;
  description?: string;
  stats?: Pick<IGearItemDisplay, 'maxWeight' | 'speed' | 'quality' | 'lowest'>;
  price?: ReactNode;
  owned?: ReactNode;
  corner?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  isActive?: boolean;
  isBroken?: boolean;
}

export function ItemCard({
  icon,
  name,
  description,
  stats = {},
  price,
  owned,
  corner,
  children,
  footer,
  isActive = false,
  isBroken = false,
  className = '',
  style,
  ...props
}: IItemCardProps) {
  const { t } = useTranslation();

  const rows = [
    stats.maxWeight !== undefined && [
      t('gear.stats.maxWeight'),
      `${formatDecimal(stats.maxWeight)} ${t('units.kg')}`,
    ],
    stats.speed !== undefined && [
      t('gear.stats.speed'),
      `×${formatDecimal(stats.speed)}`,
    ],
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
      style={{ ...style, '--lowest': stats.lowest } as CSSProperties}
      {...props}
    >
      <div className={styles.picture}>
        <ItemIcon icon={icon} className={styles.image} />
        {corner && <div className={styles.corner}>{corner}</div>}
      </div>

      <WoodenTag isPlain className={styles.tag}>
        <div className={styles.name}>
          {typeof name === 'string' ? hyphenateName(name) : name}
        </div>
        {owned && <div className={styles.owned}>{owned}</div>}
        {children}
        {description && (
          <div className={styles.description}>{hyphenate(description)}</div>
        )}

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
      </WoodenTag>
      {price && <div className={styles.price}>{price}</div>}
    </div>
  );
}
