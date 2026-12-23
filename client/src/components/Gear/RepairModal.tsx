import type { TFunction } from 'i18next';

import type { IGearItemBase } from '@/common/types';

import { UniversalModal } from '@/components/UI/modals/UniversalModal/UniversalModal';
import { WoodyButton } from '@/components/UI/buttons/WoodyButton/WoodyButton';

interface IRepairModalProps {
  repairableItems: IGearItemBase[];
  kitUid: string | null;
  onRepair: (
    kitUid: string,
    targetUid: string,
    targetType: 'rod' | 'reel',
  ) => void;
  /** The previous repair has no answer yet. */
  isRepairing: boolean;
  onClose: () => void;
  styles: Record<string, string>;
  t: TFunction;
}

export function RepairModal({
  repairableItems,
  kitUid,
  onRepair,
  isRepairing,
  onClose,
  styles,
  t,
}: IRepairModalProps) {
  const conditionColor = (val: number) =>
    val < 20 ? '#ef4444' : val < 50 ? '#fbbf24' : '#4ade80';

  return (
    <UniversalModal
      isOpen={true}
      title={t('gear.repairModal.title')}
      onClose={onClose}
      actions={
        <WoodyButton onClick={onClose} variant="red" size="sm">
          {t('common.close')}
        </WoodyButton>
      }
    >
      <div className={styles['gear__repair-list']}>
        {repairableItems.length === 0 ? (
          <div className={styles['gear__repair-empty']}>
            {t('gear.repairModal.empty')}
          </div>
        ) : (
          repairableItems.map((item) => {
            const condVal = Math.floor(item.condition ?? 0);
            const color = conditionColor(condVal);
            return (
              <button
                key={item.uid}
                type="button"
                className={styles['gear__repair-item']}
                disabled={isRepairing}
                onClick={() => {
                  if (
                    kitUid &&
                    item.uid &&
                    (item.itemType === 'rod' || item.itemType === 'reel')
                  ) {
                    onRepair(kitUid, item.uid, item.itemType);
                  }
                }}
              >
                <span className={styles['gear__repair-item-icon']}>
                  {item.icon && <img src={item.icon} alt="" />}
                </span>
                <span className={styles['gear__repair-item-info']}>
                  <span className={styles['gear__repair-item-name']}>
                    {t(`gear_items.${item.id}.name`)}
                  </span>
                  <span className={styles['gear__repair-item-cond']}>
                    {t('gear.repairModal.durability', { value: condVal })}
                  </span>
                  <span className={styles['gear__repair-item-bar']}>
                    <span
                      className={styles['gear-item__condition-fill']}
                      style={{
                        width: `${Math.max(0, condVal)}%`,
                        backgroundColor: color,
                      }}
                    />
                  </span>
                </span>
              </button>
            );
          })
        )}
      </div>
    </UniversalModal>
  );
}
