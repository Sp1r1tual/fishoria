import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { WoodyButton } from '../UI/buttons/WoodyButton/WoodyButton';

import styles from './Shop.module.css';

const MIN_QUANTITY = 1;
const MAX_QUANTITY = 99;

interface IQuantityInputProps {
  id: string;
  /** What is being counted, for screen readers. */
  itemName: string;
  value: number;
  onChange: (value: number) => void;
}

export function QuantityInput({
  id,
  itemName,
  value,
  onChange,
}: IQuantityInputProps) {
  const { t } = useTranslation();
  // The text while it is being typed: it can be empty for a moment, and the
  // number that will be bought stays the last good one.
  const [draft, setDraft] = useState<string | null>(null);

  const handleType = (text: string) => {
    const digits = text.replace(/\D/g, '').slice(0, 2);
    setDraft(digits);
    if (Number(digits) >= MIN_QUANTITY) onChange(Number(digits));
  };

  return (
    <div
      className={styles['shop-item__qty-control']}
      role="group"
      aria-label={`${t('shop.qty')}: ${itemName}`}
    >
      <WoodyButton
        variant="brown"
        size="sm"
        className={styles['shop-item__qty-btn']}
        aria-label={t('shop.less')}
        disabled={value <= MIN_QUANTITY}
        onClick={() => onChange(value - 1)}
      >
        −
      </WoodyButton>
      <input
        id={id}
        name={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        aria-label={`${t('shop.qty')}: ${itemName}`}
        value={draft ?? value}
        className={styles['shop-item__qty']}
        onFocus={(e) => e.target.select()}
        onChange={(e) => handleType(e.target.value)}
        onBlur={() => setDraft(null)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
      />
      <WoodyButton
        variant="brown"
        size="sm"
        className={styles['shop-item__qty-btn']}
        aria-label={t('shop.more')}
        disabled={value >= MAX_QUANTITY}
        onClick={() => onChange(value + 1)}
      >
        +
      </WoodyButton>
    </div>
  );
}
