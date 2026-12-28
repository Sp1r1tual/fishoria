import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { IWorld } from '@/common/types';
import { GROUNDBAIT_DURATION_HOURS, TIME_SYSTEM } from '@/common/configs/game';
import { TimeManager } from '@/game/managers/TimeManager';
import { getHourIndex, getWeatherOf } from '@/game/managers/world-clock';

import {
  GAME_TIME_SPEED,
  getHourIndex as getServerHourIndex,
  getShiftTo,
} from '../../online_server/src/game/world-clock';

const DAY_MS = 24 * 60 * 60 * 1000;
const getHour = () => TimeManager.getTime('game').getUTCHours();
const usual = (rest: Partial<IWorld> = {}): IWorld => ({
  now: Date.now(),
  shiftHours: 0,
  weather: null,
  ...rest,
});

beforeEach(() => {
  vi.useFakeTimers({ now: Date.UTC(2026, 11, 26, 17) });
  TimeManager.setWorld(usual());
  TimeManager.setOwnShift(null);
  TimeManager.setWeather(null);
});
afterEach(() => {
  vi.useRealTimers();
});

describe('the clock of the world', () => {
  it('is the same on both sides', () => {
    expect(GAME_TIME_SPEED).toBe(TIME_SYSTEM.gameTimeSpeedMultiplier);
    const now = Date.now();
    expect(getServerHourIndex(now)).toBe(getHourIndex(now));
    TimeManager.setWorld(usual({ shiftHours: getShiftTo(21, now) }));
    expect(getHour()).toBe(21);
  });

  it('does not bring a player to the same hour every day', () => {
    const hours = new Set<number>();
    for (let day = 0; day < 30; day++) {
      hours.add(getHour());
      vi.setSystemTime(Date.now() + DAY_MS);
    }
    expect(hours.size).toBeGreaterThan(15);
  });

  it('is right on a device with a wrong clock', () => {
    const now = Date.now();
    const hour = getHour();
    vi.setSystemTime(now + 40 * 60 * 1000);
    expect(getHour()).not.toBe(hour);
    TimeManager.setWorld(usual({ now }));
    expect(getHour()).toBe(hour);
  });

  it('does not twitch because of a slow answer', () => {
    const before = TimeManager.getGameTimeHours();
    TimeManager.setWorld(usual({ now: Date.now() - 2000 }));
    expect(TimeManager.getGameTimeHours()).toBe(before);
  });

  it('gives the groundbait the 16 minutes the help promises', () => {
    const minutes =
      (GROUNDBAIT_DURATION_HOURS * 60) / TIME_SYSTEM.gameTimeSpeedMultiplier;
    expect(minutes).toBeCloseTo(16, 0);
  });

  it('goes on evenly for the groundbait when a moderator moves it', () => {
    const before = TimeManager.getGameTimeHours();
    TimeManager.setGameTime((getHour() + 9) % 24);
    expect(TimeManager.getGameTimeHours()).toBe(before);
  });
});

describe('the time of a player without the others', () => {
  const getShown = () => TimeManager.getTime('game').toISOString();

  it('is wound to every minute of the same day, there and back', () => {
    const day = getShown().slice(0, 10);
    for (const minute of [0, 1439, 605, 330, 1320, 0]) {
      TimeManager.setOwnShift(TimeManager.getShiftTo(minute));
      const clock = new Date(minute * 60_000).toISOString().slice(11, 16);
      expect(getShown().slice(0, 16)).toBe(`${day}T${clock}`);
    }
  });

  it('goes on from there, whatever happens to the world', () => {
    TimeManager.setOwnShift(TimeManager.getShiftTo(6 * 60));
    vi.setSystemTime(
      Date.now() + (3.5 * 60 * 60 * 1000) / TIME_SYSTEM.gameTimeSpeedMultiplier,
    );
    TimeManager.setWorld(usual({ shiftHours: 7 }));
    expect(getHour()).toBe(9);
    TimeManager.setOwnShift(null);
    const now = Date.now();
    expect(getHour()).toBe((getHourIndex(now) + 7) % 24);
  });

  it('brings the weather that was forecast', () => {
    TimeManager.setOwnShift(TimeManager.getShiftTo(0));
    const day = TimeManager.getForecast();
    for (const hour of [18, 3, 11, 23]) {
      TimeManager.setOwnShift(TimeManager.getShiftTo(hour * 60));
      expect(TimeManager.getForecast()[0]).toBe(day[hour]);
    }
  });
});

describe('the weather of a player without the others', () => {
  it('holds whatever the time, until the forecast is back', () => {
    const forecast = TimeManager.getForecast();
    TimeManager.setWeather('rain');
    for (const hour of [0, 9, 20]) {
      TimeManager.setOwnShift(TimeManager.getShiftTo(hour * 60));
      expect(new Set(TimeManager.getForecast())).toEqual(new Set(['rain']));
    }
    TimeManager.setOwnShift(null);
    TimeManager.setWeather(null);
    expect(TimeManager.getForecast()).toEqual(forecast);
  });
});

describe('the weather of the world', () => {
  it('is as rainy as it was', () => {
    const start = getHourIndex(Date.now());
    const count = { clear: 0, cloudy: 0, rain: 0 };
    let same = 0;
    for (let i = 0; i < 20000; i++) {
      count[getWeatherOf(start + i)]++;
      if (getWeatherOf(start + i) === getWeatherOf(start + i + 1)) same++;
    }
    expect(count.clear / 20000).toBeCloseTo(0.6, 1);
    expect(count.cloudy / 20000).toBeCloseTo(0.25, 1);
    expect(count.rain / 20000).toBeCloseTo(0.15, 1);
    // Two hours together, then again 0.6² + 0.25² + 0.15².
    expect(same / 20000).toBeCloseTo(0.72, 1);
  });

  it('comes as it was forecast', () => {
    const forecast = TimeManager.getForecast();
    expect(forecast).toHaveLength(24);
    const hourMs = (60 * 60 * 1000) / TIME_SYSTEM.gameTimeSpeedMultiplier;
    vi.setSystemTime(Date.now() + 3 * hourMs);
    expect(TimeManager.getForecast().slice(0, 21)).toEqual(forecast.slice(3));
  });

  it('is changed by a moderator until its next change', () => {
    const forecast = TimeManager.getForecast();
    const other = forecast[0] === 'rain' ? 'clear' : 'rain';
    const hourIndex = getHourIndex(Date.now());
    TimeManager.setWorld(
      usual({ shiftHours: 5, weather: { hourIndex, weather: other } }),
    );
    const changed = 2 - (hourIndex % 2);
    expect(TimeManager.getForecast()).toEqual([
      ...Array.from({ length: changed }, () => other),
      ...forecast.slice(changed),
    ]);
  });
});
