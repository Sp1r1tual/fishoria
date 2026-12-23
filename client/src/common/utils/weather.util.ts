import type { TFunction } from 'i18next';

import { TIME_SYSTEM } from '@/common/configs/game/system.config';

/** The name of the weather with its icon: a clear night has the moon. */
export function getWeatherLabel(
  t: TFunction,
  weather: string,
  hour: number,
): string {
  const label = t(`weather.${weather}`);
  const isNight =
    hour >= TIME_SYSTEM.nightStart || hour < TIME_SYSTEM.morningStart;

  return weather === 'clear' && isNight ? label.replace('☀️', '🌙') : label;
}
