import { useTranslation } from 'react-i18next';

import { useFormatNumber } from '@/hooks/ui/useFormatNumber';

import { ItemIcon } from '../UI/ItemIcon/ItemIcon';
import { WoodyButton } from '../UI/buttons/WoodyButton/WoodyButton';
import { QuantityInput } from './QuantityInput';

import coinIcon from '@/assets/ui/coin.webp';

import styles from './Shop.module.css';

interface IConsumable {
  id: string;
  icon?: string;
  price: number;
}

interface IConsumableSectionProps {
  title: string;
  items: IConsumable[];
  /** Where the names and descriptions are in the translations. */
  namespace: 'baits' | 'groundbaits';
  money: number;
  ownedCounts: Record<string, number>;
  qtys: Record<string, number>;
  onQtyChange: (id: string, qty: number) => void;
  onBuy: (id: string) => void;
}

/** Things bought by the piece: baits and groundbaits. */
export function ConsumableSection({
  title,
  items,
  namespace,
  money,
  ownedCounts,
  qtys,
  onQtyChange,
  onBuy,
}: IConsumableSectionProps) {
  const { t, i18n } = useTranslation();
  const formatNumber = useFormatNumber();

  return (
    <div className={styles['shop__section']}>
      <h2 className={styles['shop__section-title']}>{title}</h2>
      <div className={styles['shop__grid']}>
        {items.map((item) => {
          const qty = qtys[item.id] ?? 1;
          const name = t(`${namespace}.${item.id}.name`);
          const descriptionKey = `${namespace}.${item.id}.description`;
          const canBuy = money >= item.price * qty;

          return (
            <div key={item.id} className={styles['shop-item']}>
              <div className={styles['shop-item__top']}>
                <div className={styles['shop-item__icon']}>
                  <ItemIcon icon={item.icon} />
                </div>
                <div className={styles['shop-item__info']}>
                  <div className={styles['shop-item__name']}>{name}</div>
                  <div
                    className={`${styles['shop-item__price']} ${
                      canBuy ? '' : styles['shop-item__price--short']
                    }`}
                  >
                    <img
                      src={coinIcon}
                      alt=""
                      className={styles['shop-item__coin-icon-sm']}
                    />
                    {formatNumber(item.price)} {t('shop.perEach')}
                  </div>
                </div>
              </div>

              {i18n.exists(descriptionKey) && (
                <div className={styles['shop-item__desc']}>
                  {t(descriptionKey)}
                </div>
              )}
              <div className={styles['shop-item__owned']}>
                {t('shop.available')}: <span>{ownedCounts[item.id] ?? 0}</span>
              </div>

              <div className={styles['shop-item__footer']}>
                <QuantityInput
                  id={`${namespace}-qty-${item.id}`}
                  itemName={name}
                  value={qty}
                  onChange={(value) => onQtyChange(item.id, value)}
                />
                <WoodyButton
                  variant="brown"
                  size="sm"
                  className={styles['shop-item__buy-btn']}
                  onClick={() => onBuy(item.id)}
                  disabled={!canBuy}
                  title={canBuy ? undefined : t('shop.notEnoughMoney')}
                  label={t('shop.buyButton', { qty })}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
