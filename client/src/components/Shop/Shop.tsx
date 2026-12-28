import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { GearItemType, IGadgetConfig } from '@/common/types';

import { useShop } from '@/hooks/game/useShop';
import { useFormatNumber } from '@/hooks/ui/useFormatNumber';
import { useGoBack } from '@/hooks/ui/useGoBack';

import { CabinBackdrop, CabinWall } from '../UI/Cabin/Cabin';
import { ConfirmChoiceModal } from '../UI/modals/ConfirmChoiceModal/ConfirmChoiceModal';
import { ScreenContainer } from '../UI/ScreenContainer/ScreenContainer';
import { CategoryTabs } from '../UI/CategoryTabs/CategoryTabs';
import { ConsumableSection } from './ConsumableSection';
import { GearSection } from './GearSection';

import {
  BAITS,
  BAIT_IDS,
  GROUNDBAITS,
  GROUNDBAIT_IDS,
  SHOP_RODS,
  SHOP_REELS,
  SHOP_LINES,
  SHOP_HOOKS,
  SHOP_GADGETS,
} from '@/common/configs/game';

import coinIcon from '@/assets/ui/coin.webp';
import shopIcon from '@/assets/ui/shop.webp';

import styles from './Shop.module.css';

const TABS = [
  'bait',
  'groundbait',
  'rods',
  'reels',
  'lines',
  'hooks',
  'gadgets',
] as const;
type TabType = (typeof TABS)[number];

const RIG_ORDER = ['float', 'feeder', 'spinning'];
const HOOKS = [...SHOP_HOOKS].sort(
  (a, b) =>
    RIG_ORDER.indexOf(a.rigType ?? 'float') -
      RIG_ORDER.indexOf(b.rigType ?? 'float') || a.price - b.price,
);

const GEAR_TABS: Partial<
  Record<
    TabType,
    { type: 'rod' | 'reel' | 'line' | 'hook' | 'gadget'; items: GearItemType[] }
  >
> = {
  rods: { type: 'rod', items: SHOP_RODS },
  reels: { type: 'reel', items: SHOP_REELS },
  lines: { type: 'line', items: SHOP_LINES },
  hooks: { type: 'hook', items: HOOKS },
  gadgets: { type: 'gadget', items: SHOP_GADGETS },
};

export function Shop() {
  const goBack = useGoBack();
  const { t } = useTranslation();
  const formatNumber = useFormatNumber();
  const [activeTab, setActiveTab] = useState<TabType>('bait');
  const gear = GEAR_TABS[activeTab];

  const {
    money,
    baitCounts,
    groundbaitCounts,
    qtys,
    modal,
    closeModal,
    setQty,
    getOwnedCount,
    handleBuyBait,
    handleBuyGroundbait,
    handleBuyGear,
    handleBuyGadget,
    isOwnedOnce,
    favoriteRigs,
  } = useShop();

  return (
    <>
      <ScreenContainer
        title={t('shop.title')}
        titleIcon={shopIcon}
        onBack={goBack}
        width="lg"
        backdrop={<CabinBackdrop />}
        headerExtra={
          <div className={styles['shop__balance']}>
            <img
              src={coinIcon}
              alt={t('shop.yourBalance')}
              className={styles['shop__coin-icon']}
            />
            {formatNumber(money)}
          </div>
        }
      >
        <div className={styles['shop__content_wrapper']}>
          <CategoryTabs
            tabs={TABS.map((id) => ({ id, label: t(`shop.tabs.${id}`) }))}
            activeTab={activeTab}
            onChange={setActiveTab}
          >
            <CabinWall label={t('shop.title')} className={styles.cabinets}>
              {activeTab === 'bait' && (
                <ConsumableSection
                  title={t('shop.tabs.bait')}
                  items={BAIT_IDS.map((id) => BAITS[id])}
                  namespace="baits"
                  money={money}
                  ownedCounts={baitCounts}
                  qtys={qtys}
                  onQtyChange={setQty}
                  onBuy={handleBuyBait}
                />
              )}
              {activeTab === 'groundbait' && (
                <ConsumableSection
                  title={t('shop.tabs.groundbait')}
                  items={GROUNDBAIT_IDS.map((id) => GROUNDBAITS[id])}
                  namespace="groundbaits"
                  money={money}
                  ownedCounts={groundbaitCounts}
                  qtys={qtys}
                  onQtyChange={setQty}
                  onBuy={handleBuyGroundbait}
                />
              )}
              {gear && (
                <GearSection
                  key={activeTab}
                  title={t(`shop.tabs.${activeTab}`)}
                  items={gear.items}
                  type={gear.type}
                  onBuy={(item) =>
                    gear.type === 'gadget'
                      ? handleBuyGadget(item as IGadgetConfig)
                      : handleBuyGear(gear.type, item)
                  }
                  money={money}
                  ownedCountFn={getOwnedCount}
                  isOwnedOnce={isOwnedOnce}
                  defaultFilter={
                    gear.type === 'rod' || gear.type === 'hook'
                      ? favoriteRigs[gear.type]
                      : 'all'
                  }
                  styles={styles}
                  t={t}
                />
              )}
            </CabinWall>
          </CategoryTabs>
        </div>
      </ScreenContainer>

      <ConfirmChoiceModal
        isOpen={modal.isOpen}
        title={modal.title}
        message={modal.message}
        icon={modal.icon}
        price={modal.price}
        refusal={modal.refusal}
        coinIcon={coinIcon}
        confirmLabel={modal.confirmLabel}
        cancelLabel={modal.cancelLabel}
        onConfirm={modal.onConfirm}
        onCancel={closeModal}
      />
    </>
  );
}
