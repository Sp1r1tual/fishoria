import { useState } from 'react';

import type { IGearItemBase } from '@/common/types';

import { useGear } from '@/hooks/game/useGear';

import { CabinBackdrop, CabinWall } from '../UI/Cabin/Cabin';
import { ScreenContainer } from '../UI/ScreenContainer/ScreenContainer';
import { ConfirmChoiceModal } from '../UI/modals/ConfirmChoiceModal/ConfirmChoiceModal';
import { Modal } from '../UI/modals/Modal/Modal';
import { ScreenHeader } from '../UI/ScreenHeader/ScreenHeader';
import { CategoryTabs } from '../UI/CategoryTabs/CategoryTabs';
import { Spinner } from '../UI/Spinner/Spinner';
import { GearCategory } from './GearCategory';
import { GearSummary } from './GearSummary';
import { RepairModal } from './RepairModal';

import equipmentIcon from '@/assets/ui/equipment.webp';

import styles from './Gear.module.css';

const GEAR_TABS = [
  'all',
  'rods',
  'reels',
  'lines',
  'hooks',
  'gadgets',
  'bait',
  'groundbait',
] as const;
type GearTabType = (typeof GEAR_TABS)[number];

/** All the gear at once is seven screens long on a phone. */
const getFirstTab = (): GearTabType =>
  window.matchMedia?.('(max-width: 639px), (max-height: 480px)').matches
    ? 'rods'
    : 'all';

export function Gear({ onClose }: { onClose?: () => void }) {
  const [isInfoOpen, setIsInfoOpen] = useState(false);
  const [activeTab, setActiveTab] = useState(getFirstTab);
  const {
    t,
    isLoading,
    player,
    activeBait,
    activeGroundbait,
    itemToDelete,
    setItemToDelete,
    repairModal,
    setRepairModal,
    handleEquip,
    confirmDelete,
    handleRepair,
    isRepairing,
    handleBack,
    getRodInstances,
    getReelInstances,
    getLineInstances,
    getHookInstances,
    getGadgetInstances,
    getOwnedBaits,
    getOwnedGroundbaits,
    getRepairableItems,
    isSpinningRod,
    hiddenHookCount,
    repairKitUid,
  } = useGear();

  const repairableItems = getRepairableItems();
  const isAll = activeTab === 'all';

  const getRepair = (itemType: 'rod' | 'reel') =>
    repairKitUid
      ? ({ uid }: IGearItemBase) => {
          if (uid) void handleRepair(repairKitUid, uid, itemType);
        }
      : undefined;

  const handleShowInfo = () => {
    setIsInfoOpen(true);
  };

  if (isLoading || !player) {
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

  const content = (
    <div className={styles['gear__inner']}>
      {onClose && (
        <>
          <ScreenHeader
            title={t('gear.title')}
            titleIcon={equipmentIcon}
            onBack={() => handleBack(onClose)}
            onInfo={handleShowInfo}
            sticky
          />
        </>
      )}

      <div className={onClose ? styles.scroller : undefined}>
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
              {(activeTab === 'all' || activeTab === 'rods') && (
                <GearCategory
                  type="rod"
                  title={t('shop.tabs.rods')}
                  items={getRodInstances()}
                  currentUid={player.equippedRodUid}
                  onRepair={getRepair('rod')}
                  onEquip={(item) => handleEquip('rod', item, item.uid ?? null)}
                  onDelete={setItemToDelete}
                  styles={styles}
                  isInAll={isAll}
                />
              )}
              {(activeTab === 'all' || activeTab === 'reels') && (
                <GearCategory
                  type="reel"
                  title={t('shop.tabs.reels')}
                  items={getReelInstances()}
                  currentUid={player.equippedReelUid}
                  onRepair={getRepair('reel')}
                  onEquip={(item) =>
                    handleEquip('reel', item, item.uid ?? null)
                  }
                  onDelete={setItemToDelete}
                  styles={styles}
                  isInAll={isAll}
                />
              )}
              {(activeTab === 'all' || activeTab === 'lines') && (
                <GearCategory
                  type="line"
                  title={t('shop.tabs.lines')}
                  items={getLineInstances()}
                  currentUid={player.equippedLineUid}
                  onEquip={(item) =>
                    handleEquip('line', item, item.uid ?? null)
                  }
                  onDelete={setItemToDelete}
                  styles={styles}
                  isInAll={isAll}
                />
              )}
              {(activeTab === 'all' || activeTab === 'hooks') && (
                <GearCategory
                  type="hook"
                  title={t('shop.tabs.hooks')}
                  items={getHookInstances()}
                  currentUid={player.equippedHookUid}
                  onEquip={(item) =>
                    handleEquip('hook', item, item.uid ?? null)
                  }
                  onDelete={setItemToDelete}
                  styles={styles}
                  isInAll={isAll}
                  isSpinningActive={isSpinningRod}
                  note={
                    hiddenHookCount > 0 &&
                    t(isSpinningRod ? 'gear.hiddenHooks' : 'gear.hiddenLures', {
                      value: hiddenHookCount,
                    })
                  }
                />
              )}
              {(activeTab === 'all' || activeTab === 'gadgets') && (
                <GearCategory
                  type="gadget"
                  title={t('shop.tabs.gadgets')}
                  items={getGadgetInstances()}
                  currentId="echo_sounder"
                  onEquip={(item) => {
                    if (item.id === 'repair_kit' && item.uid) {
                      setRepairModal({ isOpen: true, kitUid: item.uid });
                    }
                  }}
                  styles={styles}
                  isInAll={isAll}
                />
              )}
              {(activeTab === 'all' || activeTab === 'bait') && (
                <GearCategory
                  type="bait"
                  title={t('hud.bait')}
                  items={getOwnedBaits()}
                  currentId={activeBait}
                  onEquip={(item) => handleEquip('bait', item)}
                  styles={styles}
                  isInAll={isAll}
                  isUnavailable={isSpinningRod}
                  unavailableMessage={t('gear.notAvailableForSpinning')}
                />
              )}
              {(activeTab === 'all' || activeTab === 'groundbait') && (
                <GearCategory
                  type="groundbait"
                  title={t('hud.groundbait')}
                  items={getOwnedGroundbaits()}
                  currentId={activeGroundbait}
                  onEquip={(item) => handleEquip('groundbait', item)}
                  styles={styles}
                  isInAll={isAll}
                />
              )}
            </CabinWall>
          </CategoryTabs>
        </div>
      </div>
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
          repairableItems={repairableItems}
          kitUid={repairModal.kitUid}
          onRepair={handleRepair}
          isRepairing={isRepairing}
          onClose={() => setRepairModal({ isOpen: false, kitUid: null })}
          styles={styles}
          t={t}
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
