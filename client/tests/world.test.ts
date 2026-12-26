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

  it('gives the groundbait the 12 minutes the help promises', () => {
    const minutes =
      (GROUNDBAIT_DURATION_HOURS * 60) / TIME_SYSTEM.gameTimeSpeedMultiplier;
    expect(minutes).toBeCloseTo(12, 0);
  });

  it('goes on evenly for the groundbait when a moderator moves it', () => {
    const before = TimeManager.getGameTimeHours();
    TimeManager.setGameTime((getHour() + 9) % 24);
    expect(TimeManager.getGameTimeHours()).toBe(before);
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
