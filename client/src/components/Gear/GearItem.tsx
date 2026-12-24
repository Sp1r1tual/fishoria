import type { TFunction } from 'i18next';

import type { IGearItemBase, IGearItemDisplay } from '@/common/types';

import { CircleButton } from '@/components/UI/buttons/CircleButton/CircleButton';
import { ItemIcon } from '@/components/UI/ItemIcon/ItemIcon';
import { ConditionBar } from '@/components/Gear/ConditionBar';
import { activateOnKey } from '@/common/utils/a11y.util';

interface IGearItemProps {
  item: IGearItemBase;
  isSelected: boolean;
  onEquip?: (item: IGearItemBase) => void;
  onDelete?: (item: IGearItemBase) => void;
  styles: Record<string, string>;
  t: TFunction;
  name: string;
  description?: string;
  equippedLabel: string;
  /** What a click does, when it is not simply putting the item on. */
  actionLabel?: string;
  deleteTooltip?: string;
}

export function GearItem({
  item,
  isSelected,
  onEquip,
  onDelete,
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
    val < 20 ? '#ef4444' : val < 50 ? '#fbbf24' : '#4ade80';

  const displayItem = item as IGearItemDisplay;

  const canEquip = !isSelected && !isBroken && !!onEquip;

  return (
    <div
      className={[
        styles['gear-item'],
        isSelected ? styles['gear-item--equipped'] : '',
        isBroken ? styles['gear-item--broken'] : '',
      ]
        .filter(Boolean)
        .join(' ')}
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
      {onDelete && item.uid && (
        <CircleButton
          variant={isSelected ? 'brown' : 'glass'}
          size="sm"
          className={styles['gear-item__delete-btn']}
          onClick={(e) => {
            e.stopPropagation();
            onDelete(item);
          }}
          title={deleteTooltip || t('common.remove')}
        />
      )}

      {item.icon && (
        <div className={styles['gear-item__icon']}>
          <ItemIcon icon={item.icon} />
        </div>
      )}

      <div className={styles['gear-item__info']}>
        <div className={styles['gear-item__name']}>
          {name}
          {item.count !== undefined && item.count > 1 && item.id !== 'none' && (
            <span className={styles['gear-item__count']}> ×{item.count}</span>
          )}
        </div>

        {showConditionBar && conditionVal !== null && (
          <ConditionBar
            value={conditionVal}
            max={100}
            label={`${t('gear.condition')}: ${conditionVal}%`}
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
                ? '#ef4444'
                : lineLengthVal < lineTotalVal * 0.3
                  ? '#fbbf24'
                  : '#4ade80'
            }
          />
        )}

        {description && (
          <div className={styles['gear-item__desc']}>{description}</div>
        )}

        {(displayItem.maxWeight !== undefined ||
          displayItem.speed !== undefined ||
          displayItem.quality !== undefined) && (
          <div className={styles['gear-item__stats']}>
            {displayItem.maxWeight !== undefined && (
              <div className={styles['gear-item__stat']}>
                {t('gear.stats.maxWeight')}:{' '}
                <span>
                  {displayItem.maxWeight} {t('units.kg')}
                </span>
              </div>
            )}
            {displayItem.speed !== undefined && (
              <div className={styles['gear-item__stat']}>
                {t('gear.stats.speed')}: <span>×{displayItem.speed}</span>
              </div>
            )}
            {displayItem.quality !== undefined && (
              <div className={styles['gear-item__stat']}>
                {t('gear.stats.quality')}:{' '}
                <span>{Math.round(displayItem.quality * 100)}%</span>
              </div>
            )}
          </div>
        )}

        {actionLabel && canEquip && (
          <div className={styles['gear-item__status--action']}>
            {actionLabel}
          </div>
        )}
        {isSelected && (
          <div className={styles['gear-item__status--equipped']}>
            {equippedLabel}
          </div>
        )}
        {isBroken && (
          <div className={styles['gear-item__status--broken']}>
            {t('hud.broken')}
          </div>
        )}
      </div>
    </div>
  );
}
