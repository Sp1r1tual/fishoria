import { useState } from 'react';
import type { TFunction } from 'i18next';

import type {
  GearItemType,
  GearTypeType,
  IGearItemDisplay,
} from '@/common/types';

import { useFormatNumber } from '@/hooks/ui/useFormatNumber';

import { ItemIcon } from '../UI/ItemIcon/ItemIcon';
import { WoodyButton } from '../UI/buttons/WoodyButton/WoodyButton';
import { SlidingTextTabs } from '../UI/SlidingTextTabs/SlidingTextTabs';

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
  const [rodFilter, setRodFilter] = useState<'all' | 'float' | 'spinning'>(
    'all',
  );
  const [hookFilter, setHookFilter] = useState<
    'all' | 'float' | 'feeder' | 'spinning'
  >('all');

  const filteredItems =
    type === 'rod' && rodFilter !== 'all'
      ? items.filter(
          (item) =>
            (item as { rodCategory?: string }).rodCategory === rodFilter,
        )
      : type === 'hook' && hookFilter !== 'all'
        ? items.filter(
            (item) => (item as { rigType?: string }).rigType === hookFilter,
          )
        : items;

  return (
    <div className={styles['shop__section']}>
      <div className={styles['shop__section-header']}>
        <h2 className={styles['shop__section-title']}>{title}</h2>
        {type === 'rod' && (
          <SlidingTextTabs
            activeTab={rodFilter}
            onChange={(val) =>
              setRodFilter(val as 'all' | 'float' | 'spinning')
            }
            tabs={
              [
                { id: 'all', label: t('gear.categories.all') },
                { id: 'float', label: t('gear.categories.float') },
                { id: 'spinning', label: t('gear.categories.spinning') },
              ] as const
            }
          />
        )}
        {type === 'hook' && (
          <SlidingTextTabs
            activeTab={hookFilter}
            onChange={(val) =>
              setHookFilter(val as 'all' | 'float' | 'feeder' | 'spinning')
            }
            tabs={
              [
                { id: 'all', label: t('gear.categories.all') },
                { id: 'float', label: t('gear.categories.float_hook') },
                { id: 'feeder', label: t('gear.categories.feeder') },
                { id: 'spinning', label: t('gear.categories.spinning_hook') },
              ] as const
            }
          />
        )}
      </div>
      <div className={styles['shop__grid']}>
        {filteredItems.map((item) => {
          const ownedCount = ownedCountFn(type, item.id);
          const isOwned =
            type === 'gadget' && isUniqueGadget(item.id) && ownedCount > 0;
          const canBuy = money >= item.price && !isOwned;
          const displayItem = item as IGearItemDisplay;

          return (
            <div
              key={item.id}
              className={[
                styles['shop-item'],
                isOwned ? styles['shop-item--owned'] : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              <div className={styles['shop-item__top']}>
                {item.icon && (
                  <div className={styles['shop-item__icon']}>
                    <ItemIcon icon={item.icon} />
                  </div>
                )}
                <div className={styles['shop-item__info']}>
                  <div className={styles['shop-item__name']}>
                    {t(`gear_items.${item.id}.name`)}
                  </div>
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
                </div>
              </div>

              {t(`gear_items.${item.id}.description`) !==
                `gear_items.${item.id}.description` && (
                <div className={styles['shop-item__desc']}>
                  {t(`gear_items.${item.id}.description`)}
                </div>
              )}

              {(displayItem.maxWeight !== undefined ||
                displayItem.speed !== undefined ||
                displayItem.quality !== undefined) && (
                <div className={styles['shop-item__stats']}>
                  {displayItem.maxWeight !== undefined && (
                    <div className={styles['shop-item__stat']}>
                      {t('gear.stats.maxWeight')}:{' '}
                      <span>
                        {displayItem.maxWeight} {t('units.kg')}
                      </span>
                    </div>
                  )}
                  {displayItem.speed !== undefined && (
                    <div className={styles['shop-item__stat']}>
                      {t('gear.stats.speed')}: <span>×{displayItem.speed}</span>
                    </div>
                  )}
                  {displayItem.quality !== undefined && (
                    <div className={styles['shop-item__stat']}>
                      {t('gear.stats.quality')}:{' '}
                      <span>{Math.round(displayItem.quality * 100)}%</span>
                    </div>
                  )}
                </div>
              )}

              <div className={styles['shop-item__footer']}>
                <div className={styles['shop-item__owned']}>
                  {t('shop.ownedCount', { count: ownedCount })}
                </div>
                <div className={styles['shop-item__status']}>
                  <WoodyButton
                    variant="brown"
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
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
