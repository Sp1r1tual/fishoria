import { useTranslation } from 'react-i18next';

import type { IGearItemBase, IGearItemDisplay } from '@/common/types';

import { CircleButton } from '@/components/UI/buttons/CircleButton/CircleButton';
import { WoodyButton } from '@/components/UI/buttons/WoodyButton/WoodyButton';
import { ItemCard } from '@/components/UI/ItemCard/ItemCard';
import { ConditionBar } from '@/components/Gear/ConditionBar';
import { activateOnKey } from '@/common/utils/a11y.util';
import { hyphenateName } from '@/common/utils/hyphenate.util';
import { isLure } from '@/common/utils/bait.util';
import { isWornOut } from '@/common/utils/gear.util';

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

/** How worn the thing is, or how much line is left. */
function GearState({
  item,
  isBroken,
}: {
  item: IGearItemBase;
  isBroken: boolean;
}) {
  const { t } = useTranslation();

  if (item.meters != null) {
    const meters = Math.floor(item.meters);
    const total = item.totalLength ?? 100;
    return (
      <ConditionBar
        value={meters}
        max={total}
        label={`${t('gear.line')}: ${meters} / ${total} ${t('units.m')}`}
        color={getConditionColor(meters, total * 0.3)}
      />
    );
  }

  const isHook = isLure(item.id) || item.id.startsWith('hook_');
  if (item.condition == null || isHook) return null;

  const condition = Math.floor(item.condition);
  return (
    <ConditionBar
      value={condition}
      max={100}
      label={
        isBroken ? t('hud.broken') : `${t('gear.condition')}: ${condition}%`
      }
      color={getConditionColor(condition)}
    />
  );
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
  const isBroken = isWornOut(item);
  const canEquip = !isSelected && !isBroken && !!onEquip;

  const renderFooter = () => {
    if (isBroken && isRepairable && onRepair) {
      return (
        <WoodyButton
          variant="brown"
          size="sm"
          className={styles['gear-item__action']}
          label={t('gear.repair')}
          onClick={() => onRepair(item)}
        />
      );
    }
    if (isBroken) {
      return (
        <div
          className={`${styles['gear-item__state']} ${styles['gear-item__state--broken']}`}
        >
          {isRepairable ? t('gear.needsKit') : t('hud.broken')}
        </div>
      );
    }
    if (isSelected) {
      return (
        <div className={styles['gear-item__state']}>✓ {equippedLabel}</div>
      );
    }
    return (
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
    );
  };

  return (
    <ItemCard
      icon={item.icon}
      name={
        <>
          {hyphenateName(name)}
          {item.count !== undefined && item.count > 1 && (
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
      footer={renderFooter()}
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
      <GearState item={item} isBroken={isBroken} />
    </ItemCard>
  );
}
