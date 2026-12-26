import { useTranslation } from 'react-i18next';

import { useFormatNumber } from '@/hooks/ui/useFormatNumber';

import { ItemCard, ItemGrid } from '../UI/ItemCard/ItemCard';
import { SectionHeader } from '../UI/SectionHeader/SectionHeader';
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
      <SectionHeader title={title} />
      <ItemGrid isWide>
        {items.map((item) => {
          const qty = qtys[item.id] ?? 1;
          const name = t(`${namespace}.${item.id}.name`);
          const descriptionKey = `${namespace}.${item.id}.description`;
          const ownedCount = ownedCounts[item.id] ?? 0;
          const canBuy = money >= item.price * qty;

          return (
            <ItemCard
              key={item.id}
              icon={item.icon}
              name={name}
              description={i18n.exists(descriptionKey) ? t(descriptionKey) : ''}
              badge={ownedCount > 0 && `${t('shop.available')}: ${ownedCount}`}
              footer={
                <>
                  <QuantityInput
                    id={`${namespace}-qty-${item.id}`}
                    itemName={name}
                    value={qty}
                    onChange={(value) => onQtyChange(item.id, value)}
                  />
                  <WoodyButton
                    variant="green"
                    size="sm"
                    className={styles['shop-item__buy-btn']}
                    onClick={() => onBuy(item.id)}
                    disabled={!canBuy}
                    title={canBuy ? undefined : t('shop.notEnoughMoney')}
                    label={t('shop.buyButton', { qty })}
                  />
                </>
              }
            >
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
            </ItemCard>
          );
        })}
      </ItemGrid>
    </div>
  );
}
