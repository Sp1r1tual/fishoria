import { useTranslation } from 'react-i18next';
import { useRef, useState } from 'react';

import type { GroundbaitTypeType, IThrownGroundbait } from '@/common/types';

import { GameClock } from '@/components/UI/GameClock/GameClock';
import { ItemIcon } from '@/components/UI/ItemIcon/ItemIcon';

import { useAppDispatch, useAppSelector } from '@/hooks/core/useAppStore';
import { useClockTick } from '@/hooks/ui/useClockTick';
import { setThrownGroundbait } from '@/store/slices/gameSlice';
import { usePlayerQuery } from '@/queries/player.queries';
import { useConsumeMutation } from '@/queries/inventory.queries';
import { WeatherForecastModal } from '@/components/UI/modals/WeatherForecastModal/WeatherForecastModal';
import { WeatherStatus } from '@/components/UI/WeatherStatus/WeatherStatus';

import type { LakeScene } from '@/game/engine/scenes/LakeScene';
import { TimeManager } from '@/game/managers/TimeManager';

import { GROUNDBAITS, GROUNDBAIT_DURATION_HOURS } from '@/common/configs/game';
import { countBaits } from '@/common/utils/bait.util';

import styles from './LakeInfo.module.css';

interface ILakeInfoProps {
  sceneRef: React.RefObject<LakeScene | null>;
}

export function LakeInfo({ sceneRef }: ILakeInfoProps) {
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

  const portionsLeft =
    countBaits(player?.consumables).groundbaitCounts[activeGroundbait] ?? 0;

  const handleActivateGroundbait = () => {
    if (thrownHere || !currentLakeId || portionsLeft <= 0) return;

    const portion: IThrownGroundbait = {
      id: activeGroundbait as GroundbaitTypeType,
      lakeId: currentLakeId,
      expiresAt: TimeManager.getGameTimeHours() + GROUNDBAIT_DURATION_HOURS,
    };

    consumeMutation.mutate(
      { itemId: portion.id, itemType: 'groundbait' },
      { onError: () => dispatch(setThrownGroundbait(null)) },
    );
    dispatch(setThrownGroundbait(portion));
    sceneRef.current?.playGroundbaitThrow(portion.id);
  };

  const timerRef = useRef<HTMLSpanElement>(null);

  useClockTick(() => {
    if (!timerRef.current || expiresAt === null) return;
    timerRef.current.innerText = TimeManager.formatTimeRemaining(expiresAt, t);
  }, expiresAt !== null);

  const renderGroundbaitStatus = () => {
    if (!thrownHere && portionsLeft <= 0) return null;

    return (
      <div className={styles['lake-info__groundbait-status']}>
        {!thrownHere ? (
          <button
            type="button"
            className={styles['lake-info__activate-gb']}
            onClick={handleActivateGroundbait}
          >
            <ItemIcon
              icon={GROUNDBAITS[activeGroundbait]?.icon}
              className={styles['lake-info__gb-icon']}
            />
            <span className={styles['lake-info__gb-label']}>
              {t('hud.throwMix')}
            </span>{' '}
            <span>({portionsLeft})</span>
          </button>
        ) : (
          <div className={styles['lake-info__groundbait-timer-wrap']}>
            <div
              className={styles['lake-info__groundbait-timer']}
              title={t(`groundbaits.${thrownHere.id}.name`)}
            >
              <ItemIcon
                icon={GROUNDBAITS[thrownHere.id]?.icon}
                className={styles['lake-info__gb-icon']}
              />
              {t('hud.groundbait')}:
              <span ref={timerRef}>
                {TimeManager.formatTimeRemaining(thrownHere.expiresAt, t)}
              </span>
            </div>
            <button
              type="button"
              className={styles['lake-info__cancel-gb']}
              onClick={() => dispatch(setThrownGroundbait(null))}
              title={t('common.remove')}
              aria-label={t('common.remove')}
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
      <div className={styles['lake-info']}>
        <div className={styles['lake-info__name']}>
          {currentLakeId ? t(`lakes.${currentLakeId}.name`) : '–'}
        </div>

        <div className={styles['lake-info__time-row']}>
          <GameClock iconClassName={styles['lake-info__clock-icon']} />
          <WeatherStatus
            className={styles['lake-info__weather']}
            onClick={() => setIsWeatherModalOpen(true)}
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
