/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * WORLD & SYSTEM CONFIG
 * ═══════════════════════════════════════════════════════════════════════════════
 */

export const GEAR_WEAR = {
  /** Base rod wear per second */
  rodWearPerSecond: 0.007,

  /** Reel wear per second when reeling */
  reelWearReeling: 0.0135,
  /** Reel wear per second when idle */
  reelWearIdle: 0.0012,

  /** Tension multiplier for wear: 1.0 + tension * tensionWearMultiplier */
  tensionWearMultiplier: 4.5,

  /** Threshold to flush accumulated wear to UI */
  wearFlushThreshold: 0.3,
} as const;

export const CATCH_RESULT = {
  /** Weight distribution power: lower = more varied weights, higher = more small fish */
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

  /** Length calculation: length = max(minLength, weight * lengthPerKg + random * lengthJitter) */
  minLength: 5,
  lengthPerKg: 20,
  lengthJitter: 10,

  /** Trash item IDs */
  trashItems: ['old_boot', 'rusty_can', 'tangled_line', 'driftwood'],
  /** What trash weighs on the line (kg), whatever fish it took the bait from */
  trashWeight: { min: 0.2, max: 1.2 },
} as const;

export const TIME_SYSTEM = {
  /** Game time speed multiplier: 1 real second = this many game seconds */
  gameTimeSpeedMultiplier: 20,

  /** Starting hour for game time (24h format) */
  gameStartHour: 5,

  /** Time-of-day boundaries (24h format) */
  morningStart: 5,
  dayStart: 10,
  eveningStart: 18,
  nightStart: 21,
} as const;

export const SCENE_TIMING = {
  /** Auto-reset delay after escaped/broken phase (ms) */
  escapedResetDelay: 700,
  brokenResetDelay: 1000,
  /** Auto-reset delay after caught fish */
  caughtResetDelay: 1500,

  /** Cast water-boundary margin (fraction) */
  castWaterMargin: 0,

  /** Bottom detection tolerance (meters) */
  bottomDetectionTolerance: 0.05,
} as const;

export const EXPERIENCE = {
  /** Base XP gained per kilogram of fish caught */
  baseXpPerKg: 25,
  /** Minimum XP per catch */
  minXpPerCatch: 10,
} as const;

export const ECONOMY = {
  /** Base price per kilogram of fish sold */
  baseFishPricePerKg: 7,
} as const;

export const GAME_CHANCES = {
  /** Chance for bait to fall off when manually extracting float/feeder rigs */
  baitFallOffOnReset: 0.05,
} as const;
