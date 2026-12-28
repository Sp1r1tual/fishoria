import { useTranslation } from 'react-i18next';

import { useFormatNumber } from '@/hooks/ui/useFormatNumber';

import { Cabinet } from '../UI/Cabinet/Cabinet';
import { ItemCard, ItemGrid } from '../UI/ItemCard/ItemCard';
import { WoodyButton } from '../UI/buttons/WoodyButton/WoodyButton';
import { Price } from './Price';
import { QuantityInput } from './QuantityInput';

import styles from './Shop.module.css';

interface IConsumable {
  id: string;
  icon?: string;
  price: number;
}

interface IConsumableSectionProps {
  title: string;
  items: IConsumable[];
  namespace: 'baits' | 'groundbaits';
  money: number;
  ownedCounts: Record<string, number>;
  qtys: Record<string, number>;
  onQtyChange: (id: string, qty: number) => void;
  onBuy: (id: string) => void;
}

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
    <Cabinet title={title} hasAwning>
      <ItemGrid type={namespace === 'baits' ? 'bait' : 'groundbait'} isWide>
        {items.map((item) => {
          const qty = qtys[item.id] ?? 1;
          const name = t(`${namespace}.${item.id}.name`);
          const descriptionKey = `${namespace}.${item.id}.description`;
          const ownedCount = ownedCounts[item.id] ?? 0;
          const missing = Math.max(0, item.price * qty - money);

          return (
            <ItemCard
              key={item.id}
              icon={item.icon}
              name={name}
              description={i18n.exists(descriptionKey) ? t(descriptionKey) : ''}
              owned={ownedCount > 0 && `${t('shop.available')}: ${ownedCount}`}
              price={
                <Price isShort={money < item.price}>
                  {formatNumber(item.price)} {t('shop.perEach')}
                </Price>
              }
              footer={
                <>
                  <QuantityInput
                    id={`${namespace}-qty-${item.id}`}
                    itemName={name}
                    value={qty}
                    onChange={(value) => onQtyChange(item.id, value)}
                  />
                  <WoodyButton
                    id={`btn-buy-${item.id}`}
                    variant="green"
                    size="sm"
                    className={styles['shop-item__buy-btn']}
                    onClick={() => onBuy(item.id)}
                    disabled={missing > 0}
                    label={
                      missing > 0
                        ? t('shop.missing', { value: formatNumber(missing) })
                        : t('shop.buyButton', { qty })
                    }
                  />
                </>
              }
            />
          );
        })}
      </ItemGrid>
    </Cabinet>
  );
}
