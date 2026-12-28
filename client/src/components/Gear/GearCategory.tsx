import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { GearTypeType, IGearItemBase } from '@/common/types';

import { GearItem } from './GearItem';
import { GearFilter, type GearFilterType } from '../UI/GearFilter/GearFilter';
import { Cabinet, EmptyShelf, ShelfNote } from '../UI/Cabinet/Cabinet';
import { ItemGrid } from '../UI/ItemCard/ItemCard';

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
  onRepair?: (item: IGearItemBase) => void;
  /** What is not shown here, and why. */
  note?: string | false;
  /** One of many on the page: it is left out when there is nothing in it. */
  isInAll?: boolean;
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
  onRepair,
  note,
  isInAll = false,
}: IGearCategoryProps) {
  const { t, i18n } = useTranslation();
  const [filter, setFilter] = useState<GearFilterType>('all');

  const isConsumable = type === 'bait' || type === 'groundbait';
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

  if (isInAll && !note && (isUnavailable || items.length === 0)) return null;

  return (
    <Cabinet
      title={title}
      extra={
        filterType && (
          <GearFilter
            type={filterType}
            value={filter}
            onChange={setFilter}
            hasSpinning={filterType === 'rod'}
          />
        )
      }
    >
      {isUnavailable ? (
        <EmptyShelf>{unavailableMessage}</EmptyShelf>
      ) : filteredItems.length === 0 ? (
        !note && <EmptyShelf>{t('gear.empty')}</EmptyShelf>
      ) : (
        <ItemGrid type={type} isBrief={!isConsumable}>
          {filteredItems.map((item) => (
            <GearItem
              key={item.uid || item.id}
              item={item}
              isSelected={
                currentUid ? item.uid === currentUid : item.id === currentId
              }
              onEquip={onEquip}
              onDelete={onDelete}
              onRepair={onRepair}
              isRepairable={type === 'rod' || type === 'reel'}
              styles={styles}
              t={t}
              name={translate(item, 'name') || item.id}
              description={translate(item, 'description')}
              equippedLabel={
                type === 'gadget' ? t('gear.installed') : t('gear.equipped')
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
      {note && <ShelfNote>{note}</ShelfNote>}
    </Cabinet>
  );
}
