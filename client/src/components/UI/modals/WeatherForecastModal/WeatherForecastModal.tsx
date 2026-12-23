import { useTranslation } from 'react-i18next';

import { useAppSelector } from '@/hooks/core/useAppStore';

import { Modal } from '../Modal/Modal';

import { TimeManager } from '@/game/managers/TimeManager';
import { getWeatherLabel } from '@/common/utils/weather.util';

import styles from './WeatherForecastModal.module.css';

const WEATHER_TYPES = ['clear', 'cloudy', 'rain'] as const;

interface IWeatherForecastModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function WeatherForecastModal({
  isOpen,
  onClose,
}: IWeatherForecastModalProps) {
  const { t } = useTranslation();
  const weatherForecast = useAppSelector((s) => s.game.weatherForecast);
  const lastWeatherUpdateHour = useAppSelector(
    (s) => s.game.lastWeatherUpdateHour,
  );
  const day = weatherForecast.slice(0, 24);

  const startHour =
    lastWeatherUpdateHour !== null
      ? lastWeatherUpdateHour
      : new Date(TimeManager.getTime('game')).getUTCHours();

  const getHour = (index: number) => (startHour + index) % 24;
  const formatHour = (index: number) =>
    `${String(getHour(index)).padStart(2, '0')}:00`;

  /** When the weather changes: the same as the colours, but in words. */
  const changes = day
    .map((weather, index) => ({ weather, index }))
    .filter(({ weather, index }) => index === 0 || weather !== day[index - 1])
    .map(
      ({ weather, index }) =>
        `${formatHour(index)} ${getWeatherLabel(t, weather, getHour(index))}`,
    )
    .join(', ');

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('weather.forecastModalTitle', 'Weather Forecast')}
      showCloseButton
      closeButtonVariant="wooden"
    >
      <div className={styles.container}>
        <div className={styles.dayRow}>
          <div className={styles.dayLabel}>
            {t('weather.next24Hours', 'Next 24 Hours')}
          </div>
          <div className={styles.hoursGrid} role="img" aria-label={changes}>
            {day.map((weather, index) => {
              const label = getWeatherLabel(t, weather, getHour(index));

              return (
                <div
                  key={index}
                  className={`${styles.hourCell} ${styles[weather]} ${
                    index === 0 ? styles.currentHour : ''
                  }`}
                  title={`${index === 0 ? t('weather.now') : formatHour(index)} – ${label}`}
                />
              );
            })}
          </div>
          <div className={styles.timelineLabels} aria-hidden="true">
            <span>{formatHour(0)}</span>
            <span>{formatHour(12)}</span>
            <span>{formatHour(23)}</span>
          </div>
        </div>

        <ul className={styles.legend}>
          {WEATHER_TYPES.map((weather) => (
            <li key={weather} className={styles.legendItem}>
              <span className={`${styles.legendColor} ${styles[weather]}`} />
              {t(`weather.${weather}`)}
            </li>
          ))}
        </ul>
      </div>
    </Modal>
  );
}
