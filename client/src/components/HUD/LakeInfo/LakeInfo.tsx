import { useTranslation } from 'react-i18next';
import { useRef, useState, useEffect } from 'react';

import type { GroundbaitTypeType, IThrownGroundbait } from '@/common/types';

import { GameClock } from '@/components/UI/GameClock/GameClock';

import { useAppDispatch, useAppSelector } from '@/hooks/core/useAppStore';
import { setThrownGroundbait } from '@/store/slices/gameSlice';
import { usePlayerQuery } from '@/queries/player.queries';
import { useConsumeMutation } from '@/queries/inventory.queries';
import { WeatherForecastModal } from '@/components/UI/modals/WeatherForecastModal/WeatherForecastModal';
import { WeatherStatus } from '@/components/UI/WeatherStatus/WeatherStatus';

import type { LakeScene } from '@/game/engine/scenes/LakeScene';
import { GameEvents } from '@/game/engine/GameEvents';
import { TimeManager } from '@/game/managers/TimeManager';

import { GROUNDBAITS, GROUNDBAIT_DURATION_HOURS } from '@/common/configs/game';
import { activateOnKey } from '@/common/utils/a11y.util';

import styles from './LakeInfo.module.css';

interface ILakeInfoProps {
  sceneRef: React.RefObject<LakeScene | null>;
  isDebugActive?: boolean;
}

export function LakeInfo({ sceneRef, isDebugActive }: ILakeInfoProps) {
  const [isWeatherModalOpen, setIsWeatherModalOpen] = useState(false);

  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const currentLakeId = useAppSelector((s) => s.game.currentLakeId);
  const thrown = useAppSelector((s) => s.game.thrownGroundbait);
  const thrownHere = thrown?.lakeId === currentLakeId ? thrown : null;
  const expiresAt = thrownHere?.expiresAt ?? null;

  const { data: player } = usePlayerQuery();
  const activeGroundbait = player?.activeGroundbait || 'none';
  const consumeMutation = useConsumeMutation();

  const groundbaitCounts =
    player?.consumables
      .filter(
        (c: { itemType: string; itemId: string; quantity: number }) =>
          c.itemType === 'groundbait',
      )
      .reduce(
        (
          acc: Record<string, number>,
          c: { itemType: string; itemId: string; quantity: number },
        ) => ({ ...acc, [c.itemId]: c.quantity }),
        {},
      ) || {};

  const handleActivateGroundbait = () => {
    if (activeGroundbait === 'none' || thrownHere || !currentLakeId) return;
    const count = groundbaitCounts[activeGroundbait] ?? 0;
    if (count <= 0) return;

    const portion: IThrownGroundbait = {
      id: activeGroundbait as GroundbaitTypeType,
      lakeId: currentLakeId,
      expiresAt: TimeManager.getGameTimeHours() + GROUNDBAIT_DURATION_HOURS,
    };

    consumeMutation.mutate(
      { itemId: portion.id, itemType: 'groundbait' },
      // The portion was not taken from the bag, so it is not in the water.
      { onError: () => dispatch(setThrownGroundbait(null)) },
    );
    dispatch(setThrownGroundbait(portion));
    sceneRef.current?.playGroundbaitThrow();
  };

  const timerRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (expiresAt === null) return;

    const update = () => {
      if (timerRef.current) {
        timerRef.current.innerText = TimeManager.formatTimeRemaining(
          expiresAt,
          t,
        );
      }
    };

    update();
    const interval = setInterval(update, 1000);
    const unbind = GameEvents.on('timeUpdate', update);

    return () => {
      clearInterval(interval);
      unbind();
    };
  }, [expiresAt, t]);

  const renderGroundbaitStatus = () => {
    const count = groundbaitCounts[activeGroundbait] ?? 0;

    if (!thrownHere && (activeGroundbait === 'none' || count <= 0)) return null;

    return (
      <div className={styles['lake-info__groundbait-status']}>
        {!thrownHere ? (
          <div
            className={styles['lake-info__activate-gb']}
            role="button"
            tabIndex={0}
            onKeyDown={activateOnKey}
            onClick={handleActivateGroundbait}
            title={t('hud.throwMix')}
          >
            {GROUNDBAITS[activeGroundbait]?.icon?.includes('/') ? (
              <img src={GROUNDBAITS[activeGroundbait]?.icon} alt="" />
            ) : (
              <span style={{ fontSize: '1.2rem', margin: '0 4px' }}>
                {GROUNDBAITS[activeGroundbait]?.icon}
              </span>
            )}
            <span>
              {t('hud.throwMix')} ({count})
            </span>
          </div>
        ) : (
          <div className={styles['lake-info__groundbait-timer-wrap']}>
            <div
              className={styles['lake-info__groundbait-timer']}
              title={t(`groundbaits.${thrownHere.id}.name`)}
            >
              <img src={GROUNDBAITS[thrownHere.id]?.icon} alt="" />
              {t('hud.groundbait')}:
              <span ref={timerRef}>
                {TimeManager.formatTimeRemaining(thrownHere.expiresAt, t)}
              </span>
            </div>
            <button
              className={styles['lake-info__cancel-gb']}
              onClick={() => dispatch(setThrownGroundbait(null))}
            >
              ×
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className={styles['lake-info-wrapper']}>
      <div
        className={[
          styles['lake-info'],
          isDebugActive ? styles['lake-info--debug'] : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <div className={styles['lake-info__name']}>
          {currentLakeId ? t(`lakes.${currentLakeId}.name`) : '–'}
        </div>

        <div className={styles['lake-info__time-row']}>
          <GameClock
            mode="game"
            iconClassName={styles['lake-info__clock-icon']}
          />
          <WeatherStatus
            className={styles['lake-info__weather']}
            onClick={() => setIsWeatherModalOpen(true)}
            title={t('weather.viewForecast', 'View Forecast')}
          />
        </div>

        <WeatherForecastModal
          isOpen={isWeatherModalOpen}
          onClose={() => setIsWeatherModalOpen(false)}
        />
      </div>

      {renderGroundbaitStatus()}
    </div>
  );
}
