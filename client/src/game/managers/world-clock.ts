import type { WeatherType } from '@/common/types';

import { TIME_SYSTEM } from '@/common/configs/game';

/*
 * The time and the weather of the game come from the real clock, so that
 * everybody has the same without asking a server, which may be asleep.
 */

export const HOUR_MS = 60 * 60 * 1000;

export const getGameTime = (realTime: number): number =>
  realTime * TIME_SYSTEM.gameTimeSpeedMultiplier;

/** The number of the game hour since the beginning of time. */
export const getHourIndex = (realTime: number): number =>
  Math.floor(getGameTime(realTime) / HOUR_MS);

/** Looks random, but is always the same for the same number: 0–1. */
const getChance = (index: number): number => {
  let mix = Math.imul(index, 0x6d2b79f5);
  mix = Math.imul(mix ^ (mix >>> 15), mix | 1);
  mix ^= mix + Math.imul(mix ^ (mix >>> 7), mix | 61);
  return ((mix ^ (mix >>> 14)) >>> 0) / 2 ** 32;
};

/** The weather holds for some hours: changing every one, it would flicker. */
const SPELL_HOURS = 2;

export const getSpell = (hourIndex: number): number =>
  Math.floor(hourIndex / SPELL_HOURS);

export const getWeatherOf = (hourIndex: number): WeatherType => {
  const chance = getChance(getSpell(hourIndex));
  if (chance > 0.85) return 'rain';
  return chance > 0.6 ? 'cloudy' : 'clear';
};
