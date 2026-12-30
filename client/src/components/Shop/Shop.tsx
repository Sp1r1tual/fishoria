import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useShop } from '@/hooks/game/useShop';
import { useGoBack } from '@/hooks/ui/useGoBack';

import { Balance } from '../UI/Balance/Balance';
import { CabinBackdrop, CabinWall } from '../UI/Cabin/Cabin';
import { ConfirmChoiceModal } from '../UI/modals/ConfirmChoiceModal/ConfirmChoiceModal';
import { ScreenContainer } from '../UI/ScreenContainer/ScreenContainer';
import { CategoryTabs } from '../UI/CategoryTabs/CategoryTabs';
import { ConsumableSection } from './ConsumableSection';
import { GearSection } from './GearSection';

import { BAITS, GROUNDBAITS } from '@/common/configs/game';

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

const BAIT_TABS = {
  bait: Object.values(BAITS),
  groundbait: Object.values(GROUNDBAITS),
};

const GEAR_TABS = {
  rods: 'rod',
  reels: 'reel',
  lines: 'line',
  hooks: 'hook',
  gadgets: 'gadget',
} as const;

export function Shop() {
  const goBack = useGoBack();
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<TabType>('bait');
  const {
    money,
    baitCounts,
    groundbaitCounts,
    countOwned,
    isOwnedOnce,
    favoriteRigs,
    getQty,
    setQty,
    modal,
    closeModal,
    buyBait,
    buyGear,
  } = useShop();

  const renderShelf = () => {
    const title = t(`shop.tabs.${activeTab}`);

    if (activeTab === 'bait' || activeTab === 'groundbait') {
      return (
        <ConsumableSection
          title={title}
          type={activeTab}
          items={BAIT_TABS[activeTab]}
          money={money}
          ownedCounts={activeTab === 'bait' ? baitCounts : groundbaitCounts}
          getQty={getQty}
          onQtyChange={setQty}
          onBuy={(id) => buyBait(activeTab, id, getQty(id))}
        />
      );
    }

    const type = GEAR_TABS[activeTab];
    return (
      <GearSection
        key={activeTab}
        title={title}
        type={type}
        money={money}
        countOwned={countOwned}
        isOwnedOnce={isOwnedOnce}
        onBuy={(item) => buyGear(type, item)}
        defaultFilter={
          type === 'rod' || type === 'hook' ? favoriteRigs[type] : 'all'
        }
      />
    );
  };

  return (
    <>
      <ScreenContainer
        title={t('shop.title')}
        titleIcon={shopIcon}
        onBack={goBack}
        width="lg"
        backdrop={<CabinBackdrop />}
        headerExtra={
          <Balance money={money} className={styles['shop__balance']} />
        }
      >
        <div className={styles['shop__content_wrapper']}>
          <CategoryTabs
            tabs={TABS.map((id) => ({ id, label: t(`shop.tabs.${id}`) }))}
            activeTab={activeTab}
            onChange={setActiveTab}
          >
            <CabinWall label={t('shop.title')} className={styles.cabinets}>
              {renderShelf()}
            </CabinWall>
          </CategoryTabs>
        </div>
      </ScreenContainer>

      <ConfirmChoiceModal {...modal} onCancel={closeModal} />
    </>
  );
}
