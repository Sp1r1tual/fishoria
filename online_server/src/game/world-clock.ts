/**
 * The time of the game world comes from the real clock, so that everybody
 * counts the same without asking. The client has the same formula, and the
 * weather: see world-clock.ts there.
 */
export const GAME_TIME_SPEED = 29.38;

const HOUR_MS = 60 * 60 * 1000;
const HOURS_IN_DAY = 24;

export type WeatherType = 'clear' | 'cloudy' | 'rain';

/** What a moderator has changed. */
export interface IWorldChange {
  shiftHours: number;
  /** Instead of the usual weather around this hour. */
  weather: { hourIndex: number; weather: WeatherType } | null;
}

/** The number of the current game hour, without the shift. */
export const getHourIndex = (now: number): number =>
  Math.floor((now * GAME_TIME_SPEED) / HOUR_MS);

/** How far to move the clock to get this hour of the day. */
export const getShiftTo = (hour: number, now: number): number =>
  (hour - (getHourIndex(now) % HOURS_IN_DAY) + HOURS_IN_DAY) % HOURS_IN_DAY;
