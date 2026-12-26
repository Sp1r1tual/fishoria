import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useAppSelector } from '@/hooks/core/useAppStore';

import { WeatherIcon } from '../WeatherIcon/WeatherIcon';

import { TimeManager } from '@/game/managers/TimeManager';
import { GameEvents } from '@/game/engine/GameEvents';

import styles from './WeatherStatus.module.css';

interface IWeatherStatusProps {
  className?: string;
  iconClassName?: string;
  onClick: () => void;
}

/** The weather now; a press shows the forecast. */
export function WeatherStatus({
  className = '',
  iconClassName = '',
  onClick,
}: IWeatherStatusProps) {
  const { t } = useTranslation();
  const weather = useAppSelector((s) => s.game.weather);

  const [currentHour, setCurrentHour] = useState(() =>
    TimeManager.getTime('game').getUTCHours(),
  );

  useEffect(() => {
    const unsubscribe = GameEvents.on('timeUpdate', (data) => {
      if (data.mode === 'game') {
        setCurrentHour(data.hour);
      }
    });

    return () => {
      unsubscribe();
    };
  }, []);

  return (
    <button
      type="button"
      className={`${styles.weather} ${className}`}
      onClick={onClick}
      title={t('weather.viewForecast')}
    >
      <WeatherIcon
        weather={weather}
        isNight={TimeManager.getTimeOfDayAt(currentHour) === 'night'}
        className={`${styles.icon} ${iconClassName}`}
      />
      {t(`weather.${weather}`)}
    </button>
  );
}
