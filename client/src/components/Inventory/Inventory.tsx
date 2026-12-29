import { useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { useGameAudio } from '@/hooks/audio/useGameAudio';

import type { IFishCatchMetadata } from '@/common/types/player.types';

import { WoodyButton } from '../UI/buttons/WoodyButton/WoodyButton';
import { CabinBackdrop, WoodenTag } from '../UI/Cabin/Cabin';
import { Medal } from '../UI/Medal/Medal';
import { ScreenContainer } from '../UI/ScreenContainer/ScreenContainer';
import { ScrollRail } from '../UI/ScrollRail/ScrollRail';
import { ScreenHeader } from '../UI/ScreenHeader/ScreenHeader';

import { useAppDispatch } from '@/hooks/core/useAppStore';
import { useFormatNumber } from '@/hooks/ui/useFormatNumber';
import { useGoBack } from '@/hooks/ui/useGoBack';
import { navigateTo, addToast } from '@/store/slices/uiSlice';
import { usePlayerQuery } from '@/queries/player.queries';
import { useSellMutation } from '@/queries/shop.queries';

import { FISH_SPECIES } from '@/common/configs/game';
import { getBaitName } from '@/common/utils/bait.util';
import { getFishPrice, getMedal } from '@/common/utils/fish.utils';
import { formatDecimal } from '@/common/utils/number.util';

import coinIcon from '@/assets/ui/coin.webp';
import keepnetIcon from '@/assets/ui/keepnet.webp';

import { hyphenate } from '@/common/utils/hyphenate.util';

import styles from './Inventory.module.css';

export function Inventory({ isModal = false }: { isModal?: boolean }) {
  const dispatch = useAppDispatch();
  const goBack = useGoBack();
  const { data: player } = usePlayerQuery();
  const listRef = useRef<HTMLUListElement>(null);
  const sellMutation = useSellMutation();

  const money = player?.money ?? 0;
  const inventory = (player?.fishCatches ?? []).filter(
    (f: IFishCatchMetadata) => !f.isReleased,
  );

  const { onPurchase } = useGameAudio(false);
  const { t } = useTranslation();
  const formatNumber = useFormatNumber();

  const totalWeight = inventory.reduce(
    (s: number, f: IFishCatchMetadata) => s + f.weight,
    0,
  );
  const totalValue = inventory.reduce(
    (s: number, f: IFishCatchMetadata) => s + getFishPrice(f),
    0,
  );

  const handleBack = () => {
    if (isModal) {
      dispatch(navigateTo('game'));
    } else {
      goBack();
    }
  };

  const handleSellAll = async () => {
    if (inventory.length === 0) return;
    const soldAmount = totalValue;
    try {
      await sellMutation.mutateAsync();
      onPurchase();
      dispatch(
        addToast({
          message: t('inventory.soldMessage', {
            value: formatNumber(soldAmount),
          }),
          type: 'success',
        }),
      );
    } catch (e) {
      // The toast with the reason comes from the request itself.
      console.error('Failed to sell fish', e);
    }
  };

  const sellButton = inventory.length > 0 && (
    <WoodyButton
      variant="green"
      size="sm"
      id="sell-all-btn"
      onClick={handleSellAll}
      disabled={sellMutation.isPending}
    >
      {t('inventory.sellAll')}
    </WoodyButton>
  );

  const stats = [
    { label: t('inventory.fish'), value: inventory.length },
    { label: t('inventory.totalKg'), value: formatDecimal(totalWeight, 3) },
    {
      label: t('inventory.sellValue'),
      value: formatNumber(totalValue, true),
      isMoney: true,
    },
    {
      label: t('inventory.balance'),
      value: formatNumber(money, true),
      title: formatNumber(money),
      isMoney: true,
    },
  ];

  const content = (
    <div className={styles.inner}>
      {isModal && (
        <ScreenHeader
          title={t('inventory.title')}
          titleIcon={keepnetIcon}
          onBack={handleBack}
          headerExtra={sellButton}
          sticky
        />
      )}

      <dl className={`panel ${styles.stats}`}>
        {stats.map(({ label, value, title, isMoney }) => (
          <div key={label} className={styles.stat}>
            <dt>{label}</dt>
            <dd className={isMoney ? styles.money : ''} title={title}>
              {isMoney && <img src={coinIcon} alt="" />}
              {value}
            </dd>
          </div>
        ))}
      </dl>

      <section className={styles.pond} aria-label={t('inventory.title')}>
        {inventory.length === 0 ? (
          <div className={styles.empty}>
            <WoodenTag className={styles.tag}>
              <p className={styles.name}>{t('inventory.empty')}</p>
              <p>{t('inventory.goFish')}</p>
            </WoodenTag>
          </div>
        ) : (
          <ul ref={listRef} className={styles.catches}>
            {inventory.map((f: IFishCatchMetadata) => {
              const medal = getMedal(f.speciesId, f.weight);

              return (
                <li key={f.id} className={styles.catch}>
                  <img
                    src={FISH_SPECIES[f.speciesId]?.imageUrl}
                    alt=""
                    loading="lazy"
                    className={styles.fish}
                  />
                  <WoodenTag className={styles.tag}>
                    <p className={styles.name}>
                      {hyphenate(t(`fish.${f.speciesId}.name`))}
                      {medal && (
                        <Medal medal={medal} className={styles.medal} />
                      )}
                    </p>
                    <p className={styles.worth}>
                      <span title={t('inventory.table.weight')}>
                        {formatDecimal(f.weight, 3)} {t('units.kg')}
                      </span>
                      <span
                        className={styles.money}
                        title={t('inventory.table.value')}
                      >
                        <img src={coinIcon} alt="" />
                        {formatNumber(getFishPrice(f))}
                      </span>
                    </p>
                    <p className={styles.story}>
                      <span title={t('inventory.table.bait')}>
                        {getBaitName(t, f.baitUsed)}
                      </span>
                      <span title={t('inventory.table.lake')}>
                        {t(`lakes.${f.lakeId}.name`)}
                      </span>
                    </p>
                  </WoodenTag>
                </li>
              );
            })}
          </ul>
        )}
        {isModal && <ScrollRail listRef={listRef} className={styles.rail} />}
      </section>
    </div>
  );

  const jetty = <CabinBackdrop hasFloor={false} />;

  if (isModal) {
    return (
      <div className={styles.window}>
        {jetty}
        {content}
      </div>
    );
  }

  return (
    <ScreenContainer
      title={t('inventory.title')}
      titleIcon={keepnetIcon}
      onBack={handleBack}
      headerExtra={sellButton}
      width="lg"
      backdrop={jetty}
    >
      {content}
    </ScreenContainer>
  );
}
