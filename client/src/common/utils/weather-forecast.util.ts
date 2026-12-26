import type { WeatherType } from '../types';

/** The forecast covers a whole day of the game, an hour in each place. */
const HOURS = 24;

const getRandomWeather = (): WeatherType => {
  const chance = Math.random();
  if (chance > 0.85) return 'rain';
  if (chance > 0.6) return 'cloudy';
  return 'clear';
};

/**
 * The forecast from `currentHour` on, or null while the known one is still
 * right. The hours that have passed go, and new ones come at the end.
 */
export function getNextForecast(
  forecast: WeatherType[] | undefined,
  lastHour: number | null,
  currentHour: number,
): WeatherType[] | null {
  const isKnown =
    lastHour !== null && !isNaN(lastHour) && (forecast?.length ?? 0) >= HOURS;
  const passed = isKnown ? (currentHour - lastHour + HOURS) % HOURS : HOURS;
  if (passed === 0) return null;

  return [
    ...(forecast ?? []).slice(passed, HOURS),
    ...Array.from({ length: passed }, getRandomWeather),
  ].slice(-HOURS);
}
