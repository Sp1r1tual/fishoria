export const BITE_DETECTION = {
  verticalGapPenaltyFactor: 2.5,

  spinningImmediateBiteChance: 0.4,

  directBiteChance: 0.3,

  /**
   * Ratio of nibble-to-bite when a "something happens" roll succeeds.
   * actionRoll < nibbleMultiplier / (nibbleMultiplier + 1) → nibble.
   * At 2.5: ~71% nibble, ~29% bite branch.
   */
  nibbleMultiplier: 2.5,

  feederBiteMultiplier: 1.07,

  spinningBiteMultiplier: 1.1,

  nibbleProgressBase: 0.3,
  nibbleProgressRange: 0.5,

  followUpNibbleChance: 0.45,
  loseInterestChance: 0.12,
  scareChance: 0.1,

  patience: {
    graceSec: 15,
    gainPerSec: 0.04,
    maxMultiplier: 3,
  },

  silentHintSec: 20,

  outOfRangeBottomPenalty: 0.1,

  floatBottomBiteMultiplier: 0.5,

  altProgressBase: 0.4,
  altProgressRange: 0.4,
} as const;

export const INTEREST_RATES = {
  spinning: {
    speedMultipliers: {
      slow: 0.6,
      normal: 1.0,
      fast: 1.6,
    },

    follower: {
      shortMoveThreshold: 0.25,
      longMoveThreshold: 1.4,

      shortMovePenalty: 0.15,
      longMovePenalty: 0.85,
      goodMoveBonus: 0.32,

      shortPauseThreshold: 0.8,
      longPauseThreshold: 1.6,

      goodPauseBonus: 0.05,
      longPausePenalty: 1.2,

      stopDecayMultiplier: 4.0,

      initialInterestMin: 0.1,
      initialInterestRange: 0.2,
    },
  },
} as const;

export const EARLY_HOOK = {
  minInterest: 0.35,
  chanceMultiplier: 1.5,
} as const;

export const FISH_AI = {
  biteTimeoutBase: 3.0,
  biteTimeoutRange: 7.0,
} as const;

export const POPULATION = {
  lowDepthPenalty: 3.0,
  highDepthPenalty: 0.8,
} as const;
