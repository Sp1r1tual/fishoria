import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';

import type { IGadgetConfig } from '@/common/types';

import { useShop } from '@/hooks/game/useShop';
import { useFormatNumber } from '@/hooks/ui/useFormatNumber';

import { ConfirmChoiceModal } from '../UI/modals/ConfirmChoiceModal/ConfirmChoiceModal';
import { WoodyButton } from '../UI/buttons/WoodyButton/WoodyButton';
import { ScreenContainer } from '../UI/ScreenContainer/ScreenContainer';
import { GlassPanel } from '../UI/GlassPanel/GlassPanel';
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

export function Shop() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const formatNumber = useFormatNumber();
  const [activeTab, setActiveTab] = useState<TabType>('bait');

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
          <GlassPanel>
            <div className={styles['shop__tabs']}>
              {TABS.map((tab) => (
                <WoodyButton
                  key={tab}
                  variant={activeTab === tab ? 'green' : 'brown'}
                  size="sm"
                  className={styles['shop__tab']}
                  aria-pressed={activeTab === tab}
                  onClick={() => setActiveTab(tab)}
                  label={t(`shop.tabs.${tab}`)}
                />
              ))}
            </div>
          </GlassPanel>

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
            {activeTab === 'rods' && (
              <GearSection
                title={t('shop.tabs.rods')}
                items={SHOP_RODS}
                type="rod"
                onBuy={(item) => handleBuyGear('rod', item)}
                money={money}
                ownedCountFn={getOwnedCount}
                isUniqueGadget={isUniqueGadget}
                styles={styles}
                t={t}
              />
            )}
            {activeTab === 'reels' && (
              <GearSection
                title={t('shop.tabs.reels')}
                items={SHOP_REELS}
                type="reel"
                onBuy={(item) => handleBuyGear('reel', item)}
                money={money}
                ownedCountFn={getOwnedCount}
                isUniqueGadget={isUniqueGadget}
                styles={styles}
                t={t}
              />
            )}
            {activeTab === 'lines' && (
              <GearSection
                title={t('shop.tabs.lines')}
                items={SHOP_LINES}
                type="line"
                onBuy={(item) => handleBuyGear('line', item)}
                money={money}
                ownedCountFn={getOwnedCount}
                isUniqueGadget={isUniqueGadget}
                styles={styles}
                t={t}
              />
            )}
            {activeTab === 'hooks' && (
              <GearSection
                title={t('shop.tabs.hooks')}
                items={SHOP_HOOKS}
                type="hook"
                onBuy={(item) => handleBuyGear('hook', item)}
                money={money}
                ownedCountFn={getOwnedCount}
                isUniqueGadget={isUniqueGadget}
                styles={styles}
                t={t}
              />
            )}
            {activeTab === 'gadgets' && (
              <GearSection
                title={t('shop.tabs.gadgets')}
                items={SHOP_GADGETS}
                type="gadget"
                onBuy={(item) => handleBuyGadget(item as IGadgetConfig)}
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
