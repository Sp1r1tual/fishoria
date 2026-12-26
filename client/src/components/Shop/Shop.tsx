import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';

import type { GearItemType, IGadgetConfig } from '@/common/types';

import { useShop } from '@/hooks/game/useShop';
import { useFormatNumber } from '@/hooks/ui/useFormatNumber';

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

/** The tabs with tackle. The baits are sold by the piece and look another way. */
const GEAR_TABS: Partial<
  Record<
    TabType,
    { type: 'rod' | 'reel' | 'line' | 'hook' | 'gadget'; items: GearItemType[] }
  >
> = {
  rods: { type: 'rod', items: SHOP_RODS },
  reels: { type: 'reel', items: SHOP_REELS },
  lines: { type: 'line', items: SHOP_LINES },
  hooks: { type: 'hook', items: SHOP_HOOKS },
  gadgets: { type: 'gadget', items: SHOP_GADGETS },
};

export function Shop() {
  const navigate = useNavigate();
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
    isUniqueGadget,
  } = useShop();

  return (
    <>
      <ScreenContainer
        title={t('shop.title')}
        titleIcon={shopIcon}
        onBack={() => navigate('/')}
        width="lg"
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
          />

          <div className={styles['shop__tabs-container']}>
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
                isUniqueGadget={isUniqueGadget}
                styles={styles}
                t={t}
              />
            )}
          </div>
        </div>
      </ScreenContainer>

      <ConfirmChoiceModal
        isOpen={modal.isOpen}
        title={modal.title}
        message={modal.message}
        icon={modal.icon}
        price={modal.price}
        coinIcon={coinIcon}
        onConfirm={modal.onConfirm}
        onCancel={closeModal}
      />
    </>
  );
}
