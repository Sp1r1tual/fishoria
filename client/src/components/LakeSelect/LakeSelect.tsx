import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { useLakeCardAnimations } from '@/hooks/ui/useLakeCardAnimations';

import { StatBadge } from '../UI/StatBadge/StatBadge';
import { WoodyButton } from '../UI/buttons/WoodyButton/WoodyButton';
import { ScreenContainer } from '../UI/ScreenContainer/ScreenContainer';
import { ConnectingModal } from '../UI/modals/ConnectingModal/ConnectingModal';

import { useAppDispatch, useAppSelector } from '@/hooks/core/useAppStore';
import { usePlayerQuery } from '@/queries/player.queries';
import { navigateTo } from '@/store/slices/uiSlice';
import { setCurrentLake } from '@/store/slices/gameSlice';
import { updateSettings } from '@/store/slices/settingsSlice';
import { selectGlobalConnectionStatus } from '@/store/slices/onlineSlice';

import { LAKES } from '@/common/configs/game';
import { activateOnKey } from '@/common/utils/a11y.util';
import { isLakeUnlocked } from '@/common/utils/lake.util';

import boatIcon from '@/assets/ui/boat.webp';

import styles from './LakeSelect.module.css';

export function LakeSelect() {
  const dispatch = useAppDispatch();
  const { t } = useTranslation();
  const { data: player } = usePlayerQuery();
  const { descRefs, previewRefs, cardRefs, handleDescClick } =
    useLakeCardAnimations();

  const [pendingLakeId, setPendingLakeId] = useState<string | null>(null);
  const onlineMode = useAppSelector((s) => s.settings.onlineMode);
  const connectionStatus = useAppSelector(selectGlobalConnectionStatus);
  const chatConnectionStatus = useAppSelector(
    (s) => s.online.chatConnectionStatus,
  );
  const lakesOnlineStats = useAppSelector((s) => s.online.lakesOnlineStats);

  useEffect(() => {
    if (pendingLakeId && (connectionStatus === 'online' || !onlineMode)) {
      dispatch(setCurrentLake(pendingLakeId));
      dispatch(navigateTo('game'));

      setTimeout(() => {
        setPendingLakeId(null);
      }, 0);
    }
  }, [pendingLakeId, connectionStatus, onlineMode, dispatch]);

  const handleSelect = (lakeId: string) => {
    if (onlineMode && connectionStatus !== 'online') {
      setPendingLakeId(lakeId);
    } else {
      dispatch(setCurrentLake(lakeId));
      dispatch(navigateTo('game'));
    }
  };

  const handleCancelWait = () => {
    if (pendingLakeId) {
      dispatch(updateSettings({ onlineMode: false }));
      dispatch(setCurrentLake(pendingLakeId));
      dispatch(navigateTo('game'));
      setPendingLakeId(null);
    }
  };

  const handleHideWait = () => {
    setPendingLakeId(null);
  };

  return (
    <ScreenContainer
      title={t('lakeSelect.title')}
      titleIcon={boatIcon}
      onBack={() => dispatch(navigateTo('mainMenu'))}
    >
      <div className={styles['lake-select__grid']}>
        {LAKES.map((lake) => {
          const isLocked = !!player && !isLakeUnlocked(player, lake);

          return (
            <article
              key={lake.id}
              id={`lake-card-${lake.id}`}
              ref={(el) => {
                cardRefs.current[lake.id] = el;
              }}
              className={`${styles['lake-card']} ${
                isLocked ? styles['lake-card--locked'] : ''
              }`}
            >
              <div
                ref={(el) => {
                  previewRefs.current[lake.id] = el;
                }}
                className={styles['lake-card__preview']}
                style={{
                  backgroundImage: `url(${lake.timeOfDayConfig.day.bgImageUrl})`,
                }}
              >
                <div className={styles['lake-card__overlay']} />
              </div>

              <div className={styles['lake-card__badges']}>
                {onlineMode && (
                  <StatBadge
                    variant="online"
                    title={t('hud.online')}
                    label={
                      chatConnectionStatus === 'error'
                        ? 'x'
                        : lakesOnlineStats[lake.id] || 0
                    }
                    isLoading={
                      chatConnectionStatus === 'connecting' ||
                      chatConnectionStatus === 'offline'
                    }
                    icon={
                      <svg
                        viewBox="0 0 24 24"
                        width="12"
                        height="12"
                        stroke="currentColor"
                        strokeWidth="3"
                        fill="none"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                        <circle cx="12" cy="7" r="4" />
                      </svg>
                    }
                  />
                )}
                <StatBadge
                  label={t('mainMenu.level', { level: lake.unlockLevel })}
                  className={styles['lake-card__level-badge']}
                />
              </div>

              <div className={styles['lake-card__body']}>
                <div className={styles['lake-card__content']}>
                  <h2 className={styles['lake-card__name']}>
                    {t(`lakes.${lake.id}.name`)}
                  </h2>
                  <p
                    ref={(el) => {
                      descRefs.current[lake.id] = el;
                    }}
                    className={styles['lake-card__desc']}
                    role="button"
                    tabIndex={0}
                    onKeyDown={activateOnKey}
                    onClick={() => handleDescClick(lake.id)}
                  >
                    {t(`lakes.${lake.id}.description`)}
                  </p>
                </div>
                <div className={styles['lake-card__stats']}>
                  <div className={styles['lake-card__stat']}>
                    {t('hud.depth')}:{' '}
                    <span>
                      {lake.depthMap.minDepth}–{lake.depthMap.maxDepth}{' '}
                      {t('units.m')}
                    </span>
                  </div>
                </div>
              </div>

              <WoodyButton
                variant={isLocked ? 'red' : 'green'}
                size="sm"
                className={styles['lake-card__action']}
                disabled={isLocked}
                label={
                  isLocked
                    ? t('lakeSelect.opensAt', { level: lake.unlockLevel })
                    : t('lakeSelect.go')
                }
                onClick={() => handleSelect(lake.id)}
              />
            </article>
          );
        })}
      </div>

      <ConnectingModal
        isOpen={!!pendingLakeId}
        onCancel={handleCancelWait}
        onHide={handleHideWait}
      />
    </ScreenContainer>
  );
}
