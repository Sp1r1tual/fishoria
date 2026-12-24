import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useAppSelector } from '@/hooks/core/useAppStore';

import { TimeManager } from '@/game/managers/TimeManager';
import { GameEvents } from '@/game/engine/GameEvents';
import { getWeatherLabel } from '@/common/utils/weather.util';

interface IWeatherStatusProps {
  className?: string;
  onClick: () => void;
}

/** The weather now; a press shows the forecast. */
export function WeatherStatus({
  className = '',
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
      className={className}
      onClick={onClick}
      title={t('weather.viewForecast')}
    >
      {getWeatherLabel(t, weather, currentHour)}
    </button>
  );
}
