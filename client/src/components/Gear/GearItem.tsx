import type { TFunction } from 'i18next';

import type { IGearItemBase, IGearItemDisplay } from '@/common/types';

import { CircleButton } from '@/components/UI/buttons/CircleButton/CircleButton';
import { WoodyButton } from '@/components/UI/buttons/WoodyButton/WoodyButton';
import { ItemCard } from '@/components/UI/ItemCard/ItemCard';
import { ConditionBar } from '@/components/Gear/ConditionBar';
import { activateOnKey } from '@/common/utils/a11y.util';

interface IGearItemProps {
  item: IGearItemBase;
  isSelected: boolean;
  onEquip?: (item: IGearItemBase) => void;
  onDelete?: (item: IGearItemBase) => void;
  onRepair?: (item: IGearItemBase) => void;
  isRepairable?: boolean;
  styles: Record<string, string>;
  t: TFunction;
  name: string;
  description?: string;
  equippedLabel: string;
  actionLabel?: string;
  deleteTooltip?: string;
}

export function GearItem({
  item,
  isSelected,
  onEquip,
  onDelete,
  onRepair,
  isRepairable = false,
  styles,
  t,
  name,
  description,
  equippedLabel,
  actionLabel,
  deleteTooltip,
}: IGearItemProps) {
  const isBroken =
    item.isBroken || (item.condition != null && item.condition <= 0);

  const conditionVal =
    item.condition != null && item.meters == null
      ? Math.floor(item.condition)
      : null;

  const isHook =
    (item.id || '').startsWith('lure_') || (item.id || '').startsWith('hook_');

  const showConditionBar = conditionVal !== null && !isHook;

  const lineLengthVal = item.meters != null ? Math.floor(item.meters) : null;
  const lineTotalVal = item.meters != null ? (item.totalLength ?? 100) : null;

  const conditionColor = (val: number) =>
    val < 20 ? '#f87171' : val < 50 ? '#fbbf24' : '#4ade80';

  const canEquip = !isSelected && !isBroken && !!onEquip;

  return (
    <ItemCard
      icon={item.icon}
      name={
        <>
          {name}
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
            title={deleteTooltip || t('common.remove')}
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
      {showConditionBar && conditionVal !== null && (
        <ConditionBar
          value={conditionVal}
          max={100}
          label={
            isBroken
              ? t('hud.broken')
              : `${t('gear.condition')}: ${conditionVal}%`
          }
          styles={styles}
          color={conditionColor(conditionVal)}
        />
      )}

      {lineLengthVal !== null && lineTotalVal !== null && (
        <ConditionBar
          value={lineLengthVal}
          max={lineTotalVal}
          label={`${t('gear.line')}: ${lineLengthVal} / ${lineTotalVal} ${t('units.m')}`}
          styles={styles}
          color={
            lineLengthVal < 20
              ? '#f87171'
              : lineLengthVal < lineTotalVal * 0.3
                ? '#fbbf24'
                : '#4ade80'
          }
        />
      )}
    </ItemCard>
  );
}
