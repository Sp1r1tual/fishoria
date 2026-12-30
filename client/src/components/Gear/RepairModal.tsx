import { useTranslation } from 'react-i18next';

import type { IGearItemBase } from '@/common/types';

import { ProgressBar } from '../UI/ProgressBar/ProgressBar';
import { UniversalModal } from '@/components/UI/modals/UniversalModal/UniversalModal';
import { WoodyButton } from '@/components/UI/buttons/WoodyButton/WoodyButton';

import { getConditionColor } from './condition-color';

import styles from './Gear.module.css';

interface IRepairModalProps {
  repairableItems: IGearItemBase[];
  kitUid: string | null;
  onRepair: (
    kitUid: string,
    targetUid: string,
    targetType: 'rod' | 'reel',
  ) => void;
  isRepairing: boolean;
  onClose: () => void;
}

export function RepairModal({
  repairableItems,
  kitUid,
  onRepair,
  isRepairing,
  onClose,
}: IRepairModalProps) {
  const { t } = useTranslation();

  return (
    <UniversalModal
      isOpen={true}
      isWide={repairableItems.length > 1}
      title={t('gear.repairModal.title')}
      onClose={onClose}
      actions={
        <WoodyButton onClick={onClose} variant="brown">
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
                  <ProgressBar
                    value={condVal}
                    max={100}
                    color={getConditionColor(condVal)}
                    className={styles['gear__condition-bar']}
                  />
                </span>
              </button>
            );
          })
        )}
      </div>
    </UniversalModal>
  );
}
