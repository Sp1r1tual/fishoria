import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';

import { useGameAudio } from '@/hooks/audio/useGameAudio';

import type { IFishCatchMetadata } from '@/common/types/player.types';

import { WoodyButton } from '../UI/buttons/WoodyButton/WoodyButton';
import { Medal } from '../UI/Medal/Medal';
import { ScreenContainer } from '../UI/ScreenContainer/ScreenContainer';
import { ScreenHeader } from '../UI/ScreenHeader/ScreenHeader';

import { useAppDispatch } from '@/hooks/core/useAppStore';
import { useFormatNumber } from '@/hooks/ui/useFormatNumber';
import { navigateTo, addToast } from '@/store/slices/uiSlice';
import { usePlayerQuery } from '@/queries/player.queries';
import { useSellMutation } from '@/queries/shop.queries';

import { FISH_SPECIES } from '@/common/configs/game';
import { getBaitName } from '@/common/utils/bait.util';
import { getFishPrice, getMedal } from '@/common/utils/fish.utils';

import coinIcon from '@/assets/ui/coin.webp';
import keepnetIcon from '@/assets/ui/keepnet.webp';

import styles from './Inventory.module.css';

export function Inventory({ isModal = false }: { isModal?: boolean }) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { data: player } = usePlayerQuery();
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
      navigate('/');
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
    { label: t('inventory.totalKg'), value: totalWeight.toFixed(3) },
    {
      label: t('inventory.sellValue'),
      value: formatNumber(totalValue),
      isMoney: true,
    },
    {
      label: t('inventory.balance'),
      value: formatNumber(money),
      isMoney: true,
    },
  ];

  const content = (
    <div className={styles['inventory__inner']}>
      {isModal && (
        <>
          <ScreenHeader
            title={t('inventory.title')}
            titleIcon={keepnetIcon}
            onBack={handleBack}
            headerExtra={sellButton}
            sticky
          />
        </>
      )}

      <section className={styles['inventory__stats']}>
        {stats.map(({ label, value, isMoney }) => (
          <div key={label} className={styles['inventory__stat']}>
            <div
              className={`${styles['inventory__stat-value']} ${
                isMoney ? styles['inventory__stat-value--accent'] : ''
              }`}
            >
              {isMoney && (
                <img
                  src={coinIcon}
                  alt=""
                  className={styles['inventory__stat-icon']}
                />
              )}
              {value}
            </div>
            <div className={styles['inventory__stat-label']}>{label}</div>
          </div>
        ))}
      </section>

      <div className={styles.cradle}>
        {inventory.length === 0 ? (
          <section className={styles['inventory__empty-container']}>
            <div className={styles['inventory__empty']}>
              <div className={styles['inventory__empty-icon']}>
                <img src={keepnetIcon} alt="" />
              </div>
              <p>{t('inventory.empty')}</p>
              <p>{t('inventory.goFish')}</p>
            </div>
          </section>
        ) : (
          <section className={styles['inventory__table-container']}>
            <div
              className={`${styles['inventory__table-wrap']} ${
                isModal ? styles.with_fade : ''
              }`}
            >
              <table className={styles['inventory__table']}>
                <thead>
                  <tr>
                    <th>{t('inventory.table.fish')}</th>
                    <th>{t('inventory.table.weight')}</th>
                    <th>{t('inventory.table.bait')}</th>
                    <th>{t('inventory.table.lake')}</th>
                    <th>{t('inventory.table.value')}</th>
                  </tr>
                </thead>
                <tbody>
                  {inventory.map((f: IFishCatchMetadata) => {
                    const medal = getMedal(f.speciesId, f.weight);

                    return (
                      <tr key={f.id}>
                        <td>
                          <div className={styles['inventory__fish']}>
                            <img
                              src={FISH_SPECIES[f.speciesId]?.imageUrl}
                              alt=""
                              loading="lazy"
                              className={styles['inventory__fish-image']}
                            />
                            <span className={styles['inventory__fish-name']}>
                              {t(`fish.${f.speciesId}.name`)}
                            </span>
                          </div>
                        </td>
                        <td className={styles['inventory__weight']}>
                          <div>
                            {f.weight.toFixed(3)} {t('units.kg')}
                            {medal && (
                              <Medal
                                medal={medal}
                                className={styles.inventory__medal}
                              />
                            )}
                          </div>
                        </td>
                        <td className={styles['inventory__bait-cell']}>
                          {getBaitName(t, f.baitUsed)}
                        </td>
                        <td className={styles['inventory__lake-cell']}>
                          {t(`lakes.${f.lakeId}.name`)}
                        </td>
                        <td className={styles['inventory__value']}>
                          <img
                            src={coinIcon}
                            alt=""
                            className={styles['inventory__coin-icon-sm']}
                          />{' '}
                          {formatNumber(getFishPrice(f))}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </div>
  );

  if (isModal) {
    return (
      <div className={`${styles.inventory__modal_wrap} ${styles.camp}`}>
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
      width="md"
      className={styles.camp}
      backdrop={<div className={styles.lawn} />}
    >
      {content}
    </ScreenContainer>
  );
}
