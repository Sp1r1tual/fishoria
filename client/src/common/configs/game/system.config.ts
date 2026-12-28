import type { WeatherType } from '@/common/types';

export const GEAR_WEAR = {
  rodWearPerSecond: 0.007,

  reelWearReeling: 0.0135,
  reelWearIdle: 0.0012,

  tensionWearMultiplier: 4.5,

  wearFlushThreshold: 0.3,
} as const;

export const CATCH_RESULT = {
  /**
   * How quickly fish get rarer towards the biggest weight of the species. With
   * 6 every fifth has a medal, one of 15 a silver or a gold one and one of 90
   * a gold one. The price of a kilogram is made for it.
   */
  bigFishRarity: 6,

  /**
   * Share of the biggest weight of the species from which a fish gets its
   * medal; a lighter one gets none. Any medal is a trophy for the server.
   */
  medals: {
    bronze: 0.35,
    silver: 0.5,
    gold: 0.75,
  },

  minLength: 5,
  lengthPerKg: 20,
  lengthJitter: 10,

  trashItems: ['old_boot', 'rusty_can', 'tangled_line', 'driftwood'],
  trashWeight: { min: 0.2, max: 1.2 },
} as const;

export const WEATHERS: readonly WeatherType[] = ['clear', 'cloudy', 'rain'];

export const TIME_SYSTEM = {
  /**
   * A game day is 49 minutes, a night 14. With a whole number here every player would
   * always come at the same game hour, and fish bite differently at each: up to
   * 11 % more or less income for one who plays at a set time.
   */
  gameTimeSpeedMultiplier: 29.38,

  morningStart: 5,
  dayStart: 10,
  eveningStart: 17,
  nightStart: 22,
} as const;

export const SCENE_TIMING = {
  escapedResetDelay: 700,
  brokenResetDelay: 1000,
  caughtResetDelay: 1500,

  castWaterMargin: 0,

  bottomDetectionTolerance: 0.05,
} as const;

export const EXPERIENCE = {
  baseXpPerKg: 25,
  minXpPerCatch: 10,
} as const;

export const ECONOMY = {
  baseFishPricePerKg: 11,
} as const;

export const GAME_CHANCES = {
  baitFallOffOnReset: 0.05,
} as const;
