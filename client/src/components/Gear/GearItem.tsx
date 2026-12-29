import { useTranslation } from 'react-i18next';

import type { IGearItemBase, IGearItemDisplay } from '@/common/types';

import { CircleButton } from '@/components/UI/buttons/CircleButton/CircleButton';
import { WoodyButton } from '@/components/UI/buttons/WoodyButton/WoodyButton';
import { ItemCard } from '@/components/UI/ItemCard/ItemCard';
import { ConditionBar } from '@/components/Gear/ConditionBar';
import { activateOnKey } from '@/common/utils/a11y.util';
import { hyphenate } from '@/common/utils/hyphenate.util';
import { isLure } from '@/common/utils/bait.util';

import { getConditionColor } from './condition-color';

import styles from './Gear.module.css';

interface IGearItemProps {
  item: IGearItemBase;
  isSelected: boolean;
  onEquip?: (item: IGearItemBase) => void;
  onDelete?: (item: IGearItemBase) => void;
  onRepair?: (item: IGearItemBase) => void;
  isRepairable?: boolean;
  name: string;
  description?: string;
  equippedLabel: string;
  actionLabel?: string;
}

export function GearItem({
  item,
  isSelected,
  onEquip,
  onDelete,
  onRepair,
  isRepairable = false,
  name,
  description,
  equippedLabel,
  actionLabel,
}: IGearItemProps) {
  const { t } = useTranslation();
  const isBroken =
    item.isBroken || (item.condition != null && item.condition <= 0);

  const conditionVal =
    item.condition != null && item.meters == null
      ? Math.floor(item.condition)
      : null;

  const isHook = isLure(item.id) || item.id.startsWith('hook_');

  const lineLengthVal = item.meters != null ? Math.floor(item.meters) : null;
  const lineTotalVal = item.meters != null ? (item.totalLength ?? 100) : null;

  const canEquip = !isSelected && !isBroken && !!onEquip;

  return (
    <ItemCard
      icon={item.icon}
      name={
        <>
          {hyphenate(name)}
          {item.count !== undefined && item.count > 1 && item.id !== 'none' && (
            <span className={styles['gear-item__count']}> ×{item.count}</span>
          )}
        </>
      }
      description={description}
      stats={item as IGearItemDisplay}
      isActive={isSelected}
      isBroken={isBroken}
      corner={
        onDelete &&
        item.uid && (
          <CircleButton
            variant="glass"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(item);
            }}
            title={t('common.remove')}
          />
        )
      }
      footer={
        isBroken && isRepairable && onRepair ? (
          <WoodyButton
            variant="brown"
            size="sm"
            className={styles['gear-item__action']}
            label={t('gear.repair')}
            onClick={() => onRepair(item)}
          />
        ) : isBroken ? (
          <div
            className={`${styles['gear-item__state']} ${styles['gear-item__state--broken']}`}
          >
            {isRepairable ? t('gear.needsKit') : t('hud.broken')}
          </div>
        ) : isSelected ? (
          <div className={styles['gear-item__state']}>✓ {equippedLabel}</div>
        ) : (
          actionLabel &&
          canEquip && (
            <WoodyButton
              variant="green"
              size="sm"
              tabIndex={-1}
              className={styles['gear-item__action']}
              label={actionLabel}
            />
          )
        )
      }
      role="button"
      tabIndex={canEquip ? 0 : -1}
      onKeyDown={activateOnKey}
      aria-pressed={isSelected}
      aria-disabled={!canEquip}
      onClick={() => {
        if (canEquip) onEquip(item);
      }}
      style={{ cursor: canEquip ? 'pointer' : 'default' }}
    >
      {conditionVal !== null && !isHook && (
        <ConditionBar
          value={conditionVal}
          max={100}
          label={
            isBroken
              ? t('hud.broken')
              : `${t('gear.condition')}: ${conditionVal}%`
          }
          color={getConditionColor(conditionVal)}
        />
      )}

      {lineLengthVal !== null && lineTotalVal !== null && (
        <ConditionBar
          value={lineLengthVal}
          max={lineTotalVal}
          label={`${t('gear.line')}: ${lineLengthVal} / ${lineTotalVal} ${t('units.m')}`}
          color={getConditionColor(lineLengthVal, lineTotalVal * 0.3)}
        />
      )}
    </ItemCard>
  );
}
