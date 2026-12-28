import { useTranslation } from 'react-i18next';

import { useClickSound } from '@/hooks/audio/useSoundEffect';
import { useAppDispatch, useAppSelector } from '@/hooks/core/useAppStore';
import { updateSettings } from '@/store/slices/settingsSlice';

import { WeatherIcon } from '../UI/WeatherIcon/WeatherIcon';

import { WEATHERS } from '@/common/configs/game';

import styles from './TimePlayer.module.css';

interface IWeatherPickerProps {
  isNight: boolean;
  /** Says why the weather is not to be chosen now. */
  onRefuse?: () => void;
}

/** A second press on the chosen weather brings the forecast back. */
export function WeatherPicker({ isNight, onRefuse }: IWeatherPickerProps) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const playClick = useClickSound();
  const current = useAppSelector((s) => s.game.weather);
  const chosen = useAppSelector((s) => s.settings.ownWeather);

  return (
    <div
      className={styles.weather}
      role="group"
      aria-label={t('lakeSelect.weather')}
    >
      {WEATHERS.map((weather) => {
        const isChosen = weather === chosen;
        return (
          <button
            key={weather}
            type="button"
            className={`${styles.sky} ${weather === current ? styles.current : ''}`}
            aria-label={t(`weather.${weather}`)}
            aria-pressed={isChosen}
            aria-disabled={!!onRefuse}
            title={t(isChosen ? 'lakeSelect.byForecast' : `weather.${weather}`)}
            onClick={() => {
              if (onRefuse) return onRefuse();
              playClick();
              dispatch(
                updateSettings({ ownWeather: isChosen ? null : weather }),
              );
            }}
          >
            <WeatherIcon weather={weather} isNight={isNight} />
          </button>
        );
      })}
    </div>
  );
}
