import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useAppSelector } from '@/hooks/core/useAppStore';

import { WeatherIcon } from '../../WeatherIcon/WeatherIcon';

import { TimeManager } from '@/game/managers/TimeManager';
import { TIME_SYSTEM } from '@/common/configs/game';

import styles from './WeatherForecast.module.css';

const HOURS = 24;

/** The weather of the chosen hour over the next day hour by hour. */
export function WeatherForecast() {
  const { t } = useTranslation();
  const forecast = useAppSelector((s) => s.game.weatherForecast);
  const startHour = useAppSelector((s) => s.game.lastWeatherUpdateHour);
  const [chosenIndex, setChosenIndex] = useState(0);

  const now = TimeManager.getTime('game');
  const firstHour = startHour ?? now.getUTCHours();

  const hours = forecast.slice(0, HOURS).map((weather, index) => {
    const hour = (firstHour + index) % HOURS;
    const timeOfDay = TimeManager.getTimeOfDayAt(hour);
    return {
      weather,
      hour,
      timeOfDay,
      label: `${String(hour).padStart(2, '0')}:00`,
    };
  });

  const chosen = hours[chosenIndex] ?? hours[0];
  if (!chosen) return null;

  const realMinutes = Math.max(
    1,
    Math.round(
      (chosenIndex * 60 - now.getUTCMinutes()) /
        TIME_SYSTEM.gameTimeSpeedMultiplier,
    ),
  );

  return (
    <div className={styles.forecast}>
      <section
        className={`${styles.stage} ${styles[chosen.timeOfDay]} ${
          chosen.weather === 'clear' ? '' : styles.overcast
        }`}
        aria-live="polite"
      >
        <WeatherIcon
          weather={chosen.weather}
          isNight={chosen.timeOfDay === 'night'}
          className={styles.icon}
        />
        <div className={styles.now}>
          <p className={styles.when}>
            {chosenIndex === 0
              ? t('weather.now')
              : `${chosen.label} · ${t('weather.inRealTime', { minutes: realMinutes })}`}
          </p>
          <p className={styles.name}>{t(`weather.${chosen.weather}`)}</p>
          <p className={styles.part}>
            {t(`weather.parts.${chosen.timeOfDay}`)}
          </p>
        </div>
      </section>

      <section>
        <h3 className={styles.heading}>{t('weather.next24Hours')}</h3>
        <div className={styles.hours}>
          {hours.map(({ weather, timeOfDay, label }, index) => (
            <button
              key={index}
              type="button"
              className={`${styles.hour} ${
                timeOfDay === 'night' ? styles.dark : ''
              }`}
              aria-pressed={index === chosenIndex}
              aria-label={`${label}, ${t(`weather.${weather}`)}`}
              onClick={() => setChosenIndex(index)}
            >
              <span className={styles.time}>
                {index === 0 ? t('weather.now') : label}
              </span>
              <WeatherIcon
                weather={weather}
                isNight={timeOfDay === 'night'}
                className={styles.small}
              />
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
