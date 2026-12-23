import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useAppSelector } from '@/hooks/core/useAppStore';

import { TimeManager } from '@/game/managers/TimeManager';
import { GameEvents } from '@/game/engine/GameEvents';
import { activateOnKey } from '@/common/utils/a11y.util';
import { getWeatherLabel } from '@/common/utils/weather.util';

interface IWeatherStatusProps {
  className?: string;
  onClick?: () => void;
  title?: string;
}

export function WeatherStatus({
  className = '',
  onClick,
  title,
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
    <div
      className={className}
      onClick={onClick}
      title={title}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? activateOnKey : undefined}
    >
      {getWeatherLabel(t, weather, currentHour)}
    </div>
  );
}
