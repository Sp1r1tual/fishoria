import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { GearTypeType, IGearItemBase } from '@/common/types';

import { GearItem } from './GearItem';
import { GearFilter, type GearFilterType } from '../UI/GearFilter/GearFilter';
import { ItemGrid } from '../UI/ItemCard/ItemCard';
import { SectionHeader } from '../UI/SectionHeader/SectionHeader';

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
  const [filter, setFilter] = useState<GearFilterType>('all');

  const isConsumable = type === 'bait' || type === 'groundbait';
  // With a spinning rod only lures are listed: there is nothing to filter.
  const filterType =
    type === 'rod' || (type === 'hook' && !isSpinningActive) ? type : null;

  const filteredItems = items.filter((item) => {
    if (!filterType || filter === 'all') return true;
    return (type === 'rod' ? item.rodCategory : item.rigType) === filter;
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
      <SectionHeader title={title}>
        {filterType && (
          <GearFilter
            type={filterType}
            value={filter}
            onChange={setFilter}
            hasSpinning={filterType === 'rod'}
          />
        )}
      </SectionHeader>
      {isUnavailable ? (
        <div className={styles['gear__empty']}>{unavailableMessage}</div>
      ) : filteredItems.length === 0 ? (
        <div className={styles['gear__empty']}>{t('gear.empty')}</div>
      ) : (
        <ItemGrid>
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
                item.id === 'repair_kit'
                  ? t('gear.repair')
                  : isConsumable
                    ? t('gear.choose')
                    : type === 'gadget'
                      ? undefined
                      : t('gear.equip')
              }
            />
          ))}
        </ItemGrid>
      )}
    </div>
  );
}
