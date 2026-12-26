import { GameEvents } from '@/game/engine/GameEvents';
import {
  getGameTime,
  getHourIndex,
  getSpell,
  getWeatherOf,
  HOUR_MS,
} from './world-clock';

import { TIME_SYSTEM } from '@/common/configs/game';
import type {
  IWorld,
  IWorldChange,
  TimeOfDayType,
  WeatherType,
} from '@/common/types';

const HOURS_IN_DAY = 24;
/** A smaller difference is the way of the answer, not a wrong clock. */
const CLOCK_TOLERANCE_MS = 5000;

let clockErrorMs = 0;
let change: IWorldChange = { shiftHours: 0, weather: null };

const getRealTime = () => Date.now() + clockErrorMs;

const announce = () => {
  const hour = TimeManager.getTime('game').getUTCHours();
  GameEvents.emit('timeUpdate', { hour, mode: 'game' });
};

export const TimeManager = {
  getTime(mode: 'real' | 'game' = 'game'): Date {
    if (mode === 'real') {
      return new Date();
    }

    return new Date(getGameTime(getRealTime()) + change.shiftHours * HOUR_MS);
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
    const usual = getHourIndex(getRealTime()) % HOURS_IN_DAY;
    const shiftHours =
      hour === null ? 0 : (hour - usual + HOURS_IN_DAY) % HOURS_IN_DAY;
    change = { ...change, shiftHours };
    announce();
  },

  /** For this player only, until the usual weather changes. */
  setWeather(weather: WeatherType) {
    const hourIndex = getHourIndex(getRealTime());
    change = { ...change, weather: { hourIndex, weather } };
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
    const first = getHourIndex(getRealTime());
    const { weather: changed } = change;
    return Array.from({ length: HOURS_IN_DAY }, (_, i) =>
      changed && getSpell(changed.hourIndex) === getSpell(first + i)
        ? changed.weather
        : getWeatherOf(first + i),
    );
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

let lastHour = getHourIndex(getRealTime());
setInterval(() => {
  const hour = getHourIndex(getRealTime());
  if (hour === lastHour) return;
  lastHour = hour;
  announce();
}, 1000);
