import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { GearTypeType, IGearItemBase } from '@/common/types';

import { useGear } from '@/hooks/game/useGear';

import { CabinBackdrop, CabinWall } from '../UI/Cabin/Cabin';
import { ScreenContainer } from '../UI/ScreenContainer/ScreenContainer';
import { ConfirmChoiceModal } from '../UI/modals/ConfirmChoiceModal/ConfirmChoiceModal';
import { Modal } from '../UI/modals/Modal/Modal';
import { ScreenHeader } from '../UI/ScreenHeader/ScreenHeader';
import { CategoryTabs } from '../UI/CategoryTabs/CategoryTabs';
import { ScrollRail } from '../UI/ScrollRail/ScrollRail';
import { Spinner } from '../UI/Spinner/Spinner';
import { GearCategory, type IGearCategoryProps } from './GearCategory';
import { GearSummary } from './GearSummary';
import { RepairModal } from './RepairModal';

import equipmentIcon from '@/assets/ui/equipment.webp';

import styles from './Gear.module.css';

const CATEGORY_IDS = [
  'rods',
  'reels',
  'lines',
  'hooks',
  'gadgets',
  'bait',
  'groundbait',
] as const;
type CategoryIdType = (typeof CATEGORY_IDS)[number];

const GEAR_TABS = ['all', ...CATEGORY_IDS] as const;
type GearTabType = (typeof GEAR_TABS)[number];

/** All the gear at once is seven screens long on a phone. */
const getFirstTab = (): GearTabType =>
  window.matchMedia?.('(max-width: 639px), (max-height: 480px)').matches
    ? 'rods'
    : 'all';

export function Gear({ onClose }: { onClose?: () => void }) {
  const listRef = useRef<HTMLDivElement>(null);
  const [isInfoOpen, setIsInfoOpen] = useState(false);
  const [activeTab, setActiveTab] = useState(getFirstTab);
  const isAll = activeTab === 'all';
  const { t } = useTranslation();
  const {
    player,
    lists,
    itemToDelete,
    setItemToDelete,
    repairModal,
    setRepairModal,
    handleEquip,
    confirmDelete,
    handleRepair,
    isRepairing,
    handleBack,
  } = useGear();

  const handleShowInfo = () => {
    setIsInfoOpen(true);
  };

  if (!player || !lists) {
    const loading = (
      <div className={styles.gear__loading}>
        <Spinner size="lg" />
      </div>
    );

    return onClose ? (
      loading
    ) : (
      <ScreenContainer
        title={t('gear.title')}
        titleIcon={equipmentIcon}
        onBack={() => handleBack(onClose)}
        width="lg"
        backdrop={<CabinBackdrop />}
      >
        {loading}
      </ScreenContainer>
    );
  }

  const { repairKitUid, isSpinningRod, hiddenHookCount } = lists;

  const equipAs = (type: GearTypeType) => (item: IGearItemBase) =>
    handleEquip(type, item, item.uid);
  const repairAs = (type: 'rod' | 'reel') =>
    repairKitUid
      ? ({ uid }: IGearItemBase) => {
          if (uid) void handleRepair(repairKitUid, uid, type);
        }
      : undefined;

  const categories: Record<CategoryIdType, IGearCategoryProps> = {
    rods: {
      type: 'rod',
      title: t('shop.tabs.rods'),
      items: lists.rods,
      currentUid: player.equippedRodUid,
      onEquip: equipAs('rod'),
      onDelete: setItemToDelete,
      onRepair: repairAs('rod'),
    },
    reels: {
      type: 'reel',
      title: t('shop.tabs.reels'),
      items: lists.reels,
      currentUid: player.equippedReelUid,
      onEquip: equipAs('reel'),
      onDelete: setItemToDelete,
      onRepair: repairAs('reel'),
    },
    lines: {
      type: 'line',
      title: t('shop.tabs.lines'),
      items: lists.lines,
      currentUid: player.equippedLineUid,
      onEquip: equipAs('line'),
      onDelete: setItemToDelete,
    },
    hooks: {
      type: 'hook',
      title: t('shop.tabs.hooks'),
      items: lists.hooks,
      currentUid: player.equippedHookUid,
      onEquip: equipAs('hook'),
      onDelete: setItemToDelete,
      isSpinningActive: isSpinningRod,
      note:
        hiddenHookCount > 0 &&
        t(isSpinningRod ? 'gear.hiddenHooks' : 'gear.hiddenLures', {
          value: hiddenHookCount,
        }),
    },
    gadgets: {
      type: 'gadget',
      title: t('shop.tabs.gadgets'),
      items: lists.gadgets,
      currentId: 'echo_sounder',
      onEquip: ({ id, uid }) => {
        if (id === 'repair_kit' && uid) {
          setRepairModal({ isOpen: true, kitUid: uid });
        }
      },
    },
    bait: {
      type: 'bait',
      title: t('hud.bait'),
      items: lists.baits,
      currentId: player.activeBait || 'worm',
      onEquip: equipAs('bait'),
      isUnavailable: isSpinningRod,
      unavailableMessage: t('gear.notAvailableForSpinning'),
    },
    groundbait: {
      type: 'groundbait',
      title: t('hud.groundbait'),
      items: lists.groundbaits,
      currentId: player.activeGroundbait || 'none',
      onEquip: equipAs('groundbait'),
    },
  };

  const content = (
    <div className={styles['gear__inner']}>
      {onClose && (
        <ScreenHeader
          title={t('gear.title')}
          titleIcon={equipmentIcon}
          onBack={() => handleBack(onClose)}
          onInfo={handleShowInfo}
          sticky
        />
      )}

      <div ref={listRef} className={onClose ? styles.scroller : undefined}>
        <div className={styles['gear__container']}>
          {/* The boards go away together with the cabinets that hang on them. */}
          {onClose && <CabinBackdrop hasFloor={false} />}
          <GearSummary player={player} />

          <CategoryTabs
            tabs={GEAR_TABS.map((id) => ({ id, label: t(`shop.tabs.${id}`) }))}
            activeTab={activeTab}
            onChange={setActiveTab}
            isCompact={!!onClose}
          >
            <CabinWall
              label={t('gear.title')}
              className={`${styles.cabinets} ${onClose ? styles.in_window : ''}`}
            >
              {CATEGORY_IDS.map(
                (id) =>
                  (isAll || activeTab === id) && (
                    <GearCategory
                      key={id}
                      {...categories[id]}
                      isInAll={isAll}
                    />
                  ),
              )}
            </CabinWall>
          </CategoryTabs>
        </div>
      </div>
      {onClose && <ScrollRail listRef={listRef} className={styles.rail} />}
    </div>
  );

  const modals = (
    <>
      <ConfirmChoiceModal
        isOpen={!!itemToDelete}
        title={t('inventory.deleteConfirmTitle')}
        message={t('inventory.deleteConfirmMessage', {
          name: itemToDelete && t(`gear_items.${itemToDelete.id}.name`),
        })}
        icon={itemToDelete?.icon}
        onConfirm={confirmDelete}
        onCancel={() => setItemToDelete(null)}
        confirmLabel={t('inventory.deleteConfirmBtn')}
        confirmButtonVariant="red"
      />

      {repairModal.isOpen && (
        <RepairModal
          repairableItems={lists.repairable}
          kitUid={repairModal.kitUid}
          onRepair={handleRepair}
          isRepairing={isRepairing}
          onClose={() => setRepairModal({ isOpen: false, kitUid: null })}
        />
      )}

      <Modal
        isOpen={isInfoOpen}
        onClose={() => setIsInfoOpen(false)}
        title={t('gear.title')}
        showCloseButton
        maxWidth="500px"
      >
        <img src={equipmentIcon} alt="" className={styles['gear__info-icon']} />
        <p className={`panel-inset ${styles['gear__info-text']}`}>
          {t('gear.equipment_guide')}
        </p>
      </Modal>
    </>
  );

  if (onClose) {
    return (
      <div className={styles['gear--modal']}>
        <CabinBackdrop hasFloor={false} />
        {content}
        {modals}
      </div>
    );
  }

  return (
    <ScreenContainer
      title={t('gear.title')}
      titleIcon={equipmentIcon}
      onBack={() => handleBack(onClose)}
      onInfo={handleShowInfo}
      width="lg"
      backdrop={<CabinBackdrop />}
    >
      {content}
      {modals}
    </ScreenContainer>
  );
}
