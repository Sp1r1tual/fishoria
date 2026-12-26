import { useState } from 'react';
import type { TFunction } from 'i18next';

import type {
  GearItemType,
  GearTypeType,
  IGearItemDisplay,
} from '@/common/types';

import { useFormatNumber } from '@/hooks/ui/useFormatNumber';

import { WoodyButton } from '../UI/buttons/WoodyButton/WoodyButton';
import { ItemCard, ItemGrid } from '../UI/ItemCard/ItemCard';
import { SectionHeader } from '../UI/SectionHeader/SectionHeader';
import { GearFilter, type GearFilterType } from '../UI/GearFilter/GearFilter';

import coinIcon from '@/assets/ui/coin.webp';

interface IGearSectionProps {
  title: string;
  items: GearItemType[];
  type: GearTypeType;
  onBuy: (item: GearItemType) => void;
  money: number;
  ownedCountFn: (type: GearTypeType, id: string) => number;
  isUniqueGadget: (id: string) => boolean;
  styles: Record<string, string>;
  t: TFunction;
}

export function GearSection({
  title,
  items,
  type,
  onBuy,
  money,
  ownedCountFn,
  isUniqueGadget,
  styles,
  t,
}: IGearSectionProps) {
  const formatNumber = useFormatNumber();
  const [filter, setFilter] = useState<GearFilterType>('all');

  const filteredItems = items.filter((item) => {
    const { rodCategory, rigType } = item as IGearItemDisplay;
    if (filter === 'all') return true;
    return (type === 'rod' ? rodCategory : rigType) === filter;
  });

  return (
    <div className={styles['shop__section']}>
      <SectionHeader title={title}>
        {(type === 'rod' || type === 'hook') && (
          <GearFilter type={type} value={filter} onChange={setFilter} />
        )}
      </SectionHeader>
      <ItemGrid>
        {filteredItems.map((item) => {
          const ownedCount = ownedCountFn(type, item.id);
          const isOwned =
            type === 'gadget' && isUniqueGadget(item.id) && ownedCount > 0;
          const canBuy = money >= item.price && !isOwned;

          return (
            <ItemCard
              key={item.id}
              icon={item.icon}
              name={t(`gear_items.${item.id}.name`)}
              description={t(`gear_items.${item.id}.description`, '')}
              stats={item as IGearItemDisplay}
              badge={ownedCount > 0 && `${t('shop.available')}: ${ownedCount}`}
              footer={
                <>
                  <div
                    className={`${styles['shop-item__price']} ${
                      money >= item.price
                        ? ''
                        : styles['shop-item__price--short']
                    }`}
                  >
                    {item.price === 0 ? (
                      t('shop.starter')
                    ) : (
                      <>
                        <img
                          src={coinIcon}
                          alt=""
                          className={styles['shop-item__coin-icon-sm']}
                        />
                        {formatNumber(item.price)}
                      </>
                    )}
                  </div>
                  <WoodyButton
                    variant="green"
                    size="sm"
                    className={styles['shop-item__buy-btn']}
                    onClick={() => onBuy(item)}
                    disabled={!canBuy}
                    title={
                      money >= item.price ? undefined : t('shop.notEnoughMoney')
                    }
                    label={
                      isOwned
                        ? t('shop.owned')
                        : item.price === 0
                          ? t('shop.free')
                          : t('shop.buyItem')
                    }
                  />
                </>
              }
            />
          );
        })}
      </ItemGrid>
    </div>
  );
}
