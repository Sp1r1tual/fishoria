import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { GearTypeType, IGearItemBase } from '@/common/types';

import { GearItem } from './GearItem';
import { SlidingTextTabs } from '../UI/SlidingTextTabs/SlidingTextTabs';

interface IGearCategoryProps {
  type: GearTypeType;
  title: string;
  items: IGearItemBase[];
  currentId?: string;
  currentUid?: string | null;
  onEquip?: (item: IGearItemBase) => void;
  onDelete?: (item: IGearItemBase) => void;
  styles: Record<string, string>;
  isUnavailable?: boolean;
  unavailableMessage?: string;
  isSpinningActive?: boolean;
}

export function GearCategory({
  type,
  title,
  items,
  currentId,
  currentUid,
  onEquip,
  onDelete,
  styles,
  isUnavailable,
  unavailableMessage,
  isSpinningActive,
}: IGearCategoryProps) {
  const { t, i18n } = useTranslation();
  const [rodFilter, setRodFilter] = useState<'all' | 'float' | 'spinning'>(
    'all',
  );
  const [hookFilter, setHookFilter] = useState<'all' | 'float' | 'feeder'>(
    'all',
  );

  const isConsumable = type === 'bait' || type === 'groundbait';
  // With a spinning rod only lures are listed: there is nothing to filter.
  const hasHookFilter = type === 'hook' && !isSpinningActive;

  const filteredItems = items.filter((item) => {
    if (type === 'rod' && rodFilter !== 'all') {
      return item.rodCategory === rodFilter;
    }
    if (hasHookFilter && hookFilter !== 'all') {
      return item.rigType === hookFilter;
    }
    return true;
  });

  const namespace =
    type === 'bait'
      ? 'baits'
      : type === 'groundbait'
        ? 'groundbaits'
        : 'gear_items';

  const translate = (item: IGearItemBase, field: 'name' | 'description') => {
    const key = `${namespace}.${item.id}.${field}`;
    return i18n.exists(key) ? t(key) : item[field];
  };

  return (
    <div className={styles['gear__section']}>
      <div className={styles['gear__section-header']}>
        <h2 className={styles['gear__section-title']}>{title}</h2>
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
        {hasHookFilter && (
          <SlidingTextTabs
            activeTab={hookFilter}
            onChange={(val) => setHookFilter(val as 'all' | 'float' | 'feeder')}
            tabs={
              [
                { id: 'all', label: t('gear.categories.all') },
                { id: 'float', label: t('gear.categories.float_hook') },
                { id: 'feeder', label: t('gear.categories.feeder') },
              ] as const
            }
          />
        )}
      </div>
      {isUnavailable ? (
        <div className={styles['gear__empty']}>{unavailableMessage}</div>
      ) : filteredItems.length === 0 ? (
        <div className={styles['gear__empty']}>{t('gear.empty')}</div>
      ) : (
        <div className={styles['gear__grid']}>
          {filteredItems.map((item) => (
            <GearItem
              key={item.uid || item.id}
              item={item}
              isSelected={
                currentUid ? item.uid === currentUid : item.id === currentId
              }
              onEquip={onEquip}
              onDelete={onDelete}
              styles={styles}
              t={t}
              name={translate(item, 'name') || item.id}
              description={translate(item, 'description')}
              equippedLabel={
                isConsumable ? t('hud.active') : t('gear.equipped')
              }
              actionLabel={
                item.id === 'repair_kit' ? t('gear.repair') : undefined
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
