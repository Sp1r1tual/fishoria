import { GameEvents } from '@/game/engine/GameEvents';
import { getGameTime, getSpell, getWeatherOf, HOUR_MS } from './world-clock';

import { TIME_SYSTEM } from '@/common/configs/game';
import type {
  IWorld,
  IWorldChange,
  TimeOfDayType,
  WeatherType,
} from '@/common/types';

const HOURS_IN_DAY = 24;
const MINUTE_MS = 60 * 1000;
const DAY_MS = HOURS_IN_DAY * HOUR_MS;
/** A smaller difference is the way of the answer, not a wrong clock. */
const CLOCK_TOLERANCE_MS = 5000;

let clockErrorMs = 0;
let change: IWorldChange = { shiftHours: 0, weather: null };
/** How far a player without the others has moved the time. */
let ownShiftMs: number | null = null;
/** The weather such a player has chosen instead of the forecast. */
let ownWeather: WeatherType | null = null;

const getRealTime = () => Date.now() + clockErrorMs;

/** The weather goes with the time a player has moved, as in the forecast. */
const getWeatherHour = () =>
  Math.floor((getGameTime(getRealTime()) + (ownShiftMs ?? 0)) / HOUR_MS);

const announce = () => {
  const hour = TimeManager.getTime('game').getUTCHours();
  GameEvents.emit('timeUpdate', { hour, mode: 'game' });
};

export const TimeManager = {
  getTime(mode: 'real' | 'game' = 'game'): Date {
    if (mode === 'real') {
      return new Date();
    }

    const shiftMs = ownShiftMs ?? change.shiftHours * HOUR_MS;
    return new Date(getGameTime(getRealTime()) + shiftMs);
  },

  getTimeOfDay(mode: 'real' | 'game' = 'game'): TimeOfDayType {
    return this.getTimeOfDayAt(this.getTime(mode).getUTCHours());
  },

  getTimeOfDayAt(h: number): TimeOfDayType {
    if (h >= TIME_SYSTEM.nightStart || h < TIME_SYSTEM.morningStart)
      return 'night';
    if (h >= TIME_SYSTEM.eveningStart) return 'evening';
    if (h >= TIME_SYSTEM.dayStart) return 'day';
    return 'morning';
  },

  /** For this player only. */
  setGameTime(hour: number | null) {
    this.setOwnShift(hour === null ? null : this.getShiftTo(hour * 60));
  },

  /** For this player only. Without a shift the time of the world comes back. */
  setOwnShift(shiftMs: number | null) {
    ownShiftMs = shiftMs;
    announce();
  },

  /** The shift that brings this minute of the day that is shown now. */
  getShiftTo(minuteOfDay: number): number {
    const shown = this.getTime('game').getTime();
    const dayStart = Math.floor(shown / DAY_MS) * DAY_MS;
    const wanted = dayStart + minuteOfDay * MINUTE_MS;
    // Rounded up: a hair less would show the minute before.
    return Math.ceil(wanted - getGameTime(getRealTime()));
  },

  /** For this player only. It holds until null brings the forecast back. */
  setWeather(weather: WeatherType | null) {
    ownWeather = weather;
    announce();
  },

  /** The world as the server knows it: it corrects a wrong clock as well. */
  setWorld({ now, shiftHours, weather }: IWorld) {
    const error = now - Date.now();
    clockErrorMs = Math.abs(error) > CLOCK_TOLERANCE_MS ? error : 0;
    change = { shiftHours, weather };
    announce();
  },

  /** The weather of this hour and of the next ones. */
  getForecast(): WeatherType[] {
    const first = getWeatherHour();
    const { weather: changed } = change;
    return Array.from({ length: HOURS_IN_DAY }, (_, i) => {
      if (ownWeather) return ownWeather;
      return changed && getSpell(changed.hourIndex) === getSpell(first + i)
        ? changed.weather
        : getWeatherOf(first + i);
    });
  },

  /**
   * Returns the absolute game time in hours since the Unix epoch, whatever
   * moderators do. Used to compare timestamps (e.g., end of baiting).
   * For the hour of the day (0-23) use getTime('game').getUTCHours().
   */
  getGameTimeHours(): number {
    return getGameTime(getRealTime()) / HOUR_MS;
  },

  formatTimeRemaining(
    targetHours: number,
    t?: (key: string) => string,
  ): string {
    const current = this.getGameTimeHours();
    const diffHours = targetHours - current;
    if (diffHours <= 0) return '0';

    const totalMinutes = Math.floor(diffHours * 60);

    if (diffHours >= 1) {
      const hrs = Math.ceil(diffHours);
      const hourLabel = t ? t('units.hour') : 'h';
      return `${hrs} ${hourLabel}`;
    }

    const mins = Math.max(1, totalMinutes);
    const minLabel = t ? t('units.min') : 'm';
    return `${mins} ${minLabel}`;
  },
};

const getShownHour = () =>
  Math.floor(TimeManager.getTime('game').getTime() / HOUR_MS);

let lastHour = getShownHour();
setInterval(() => {
  const hour = getShownHour();
  if (hour === lastHour) return;
  lastHour = hour;
  announce();
}, 1000);
