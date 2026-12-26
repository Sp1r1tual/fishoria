export const GEAR_WEAR = {
  rodWearPerSecond: 0.007,

  reelWearReeling: 0.0135,
  reelWearIdle: 0.0012,

  tensionWearMultiplier: 4.5,

  wearFlushThreshold: 0.3,
} as const;

export const CATCH_RESULT = {
  weightDistributionPower: 2.2,

  /**
   * Share of the biggest weight of the species from which a fish gets its
   * medal; a lighter one gets none. The server counts gold as a trophy.
   */
  medals: {
    bronze: 0.25,
    silver: 0.5,
    gold: 0.75,
  },

  minLength: 5,
  lengthPerKg: 20,
  lengthJitter: 10,

  trashItems: ['old_boot', 'rusty_can', 'tangled_line', 'driftwood'],
  trashWeight: { min: 0.2, max: 1.2 },
} as const;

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
  baseFishPricePerKg: 7,
} as const;

export const GAME_CHANCES = {
  baitFallOffOnReset: 0.05,
} as const;
