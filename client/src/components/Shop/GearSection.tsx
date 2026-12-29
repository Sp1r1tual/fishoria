import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type {
  GearItemType,
  GearTypeType,
  IGearItemDisplay,
} from '@/common/types';

import { useFormatNumber } from '@/hooks/ui/useFormatNumber';

import { WoodyButton } from '../UI/buttons/WoodyButton/WoodyButton';
import { Price } from './Price';
import { Cabinet } from '../UI/Cabinet/Cabinet';
import { ItemCard, ItemGrid } from '../UI/ItemCard/ItemCard';
import { GearFilter, type GearFilterType } from '../UI/GearFilter/GearFilter';

import styles from './Shop.module.css';

interface IGearSectionProps {
  title: string;
  items: GearItemType[];
  type: GearTypeType;
  onBuy: (item: GearItemType) => void;
  money: number;
  ownedCountFn: (type: GearTypeType, id: string) => number;
  isOwnedOnce: (item: GearItemType) => boolean;
  defaultFilter: GearFilterType;
}

export function GearSection({
  title,
  items,
  type,
  onBuy,
  money,
  ownedCountFn,
  isOwnedOnce,
  defaultFilter,
}: IGearSectionProps) {
  const { t } = useTranslation();
  const formatNumber = useFormatNumber();
  const [filter, setFilter] = useState(defaultFilter);

  const filteredItems = items.filter((item) => {
    const { rodCategory, rigType } = item as IGearItemDisplay;
    if (filter === 'all') return true;
    return (type === 'rod' ? rodCategory : rigType) === filter;
  });

  return (
    <Cabinet
      hasAwning
      title={title}
      extra={
        (type === 'rod' || type === 'hook') && (
          <GearFilter type={type} value={filter} onChange={setFilter} />
        )
      }
    >
      <ItemGrid type={type}>
        {filteredItems.map((item) => {
          const ownedCount = ownedCountFn(type, item.id);
          const isOwned = isOwnedOnce(item);
          const missing = isOwned ? 0 : Math.max(0, item.price - money);

          return (
            <ItemCard
              key={item.id}
              icon={item.icon}
              name={t(`gear_items.${item.id}.name`)}
              description={t(`gear_items.${item.id}.description`, '')}
              stats={item as IGearItemDisplay}
              owned={ownedCount > 0 && `${t('shop.available')}: ${ownedCount}`}
              price={
                <Price isShort={missing > 0}>
                  {item.price > 0 && formatNumber(item.price)}
                </Price>
              }
              footer={
                <WoodyButton
                  variant="green"
                  size="sm"
                  className={styles['shop-item__buy-btn']}
                  onClick={() => onBuy(item)}
                  disabled={isOwned || missing > 0}
                  label={
                    isOwned
                      ? t('shop.owned')
                      : missing > 0
                        ? t('shop.missing', { value: formatNumber(missing) })
                        : item.price === 0
                          ? t('shop.free')
                          : t('shop.buyItem')
                  }
                />
              }
            />
          );
        })}
      </ItemGrid>
    </Cabinet>
  );
}
