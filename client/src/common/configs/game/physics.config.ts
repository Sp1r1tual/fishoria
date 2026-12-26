export const REELING_PHYSICS = {
  /**
   * Heavy fish come in slower: speed / (1 + loadSlowdown * load ^ exponent),
   * see FIGHT.load.
   */
  loadSlowdown: 1.5,
  loadSlowdownExponent: 0.7,
  tiredPullBonus: 0.3,

  reelSpinUpSec: 0.35,
  reelSpinDownSec: 0.15,

  pullSpeedScale: 65.0,
  minPullSpeed: 15.0,
  shoreBoundaryPx: 4,
  referenceHeight: 800,
} as const;

export const FIGHT = {
  strength: { weakestKg: 0.1, tenfolds: 3 },
  /**
   * How hard the fish is on the line: base + strength * byStrength. Strong
   * tackle does not make it weaker. Near the limit of the tackle its share of
   * that limit counts instead, and above 1 the fish is too heavy.
   */
  load: { base: 0.08, byStrength: 0.8 },
  minMoveStrength: 0.13,

  moves: {
    run: { sec: [0.7, 1.2], perStrength: 0.8, speed: 1, pull: 1, cost: 1.6 },
    sweep: {
      sec: [1.1, 1.9],
      perStrength: 0.8,
      speed: 1.15,
      pull: 0.4,
      cost: 1.2,
    },
    charge: {
      sec: [0.9, 1.5],
      perStrength: 0.4,
      speed: 0.8,
      pull: 0,
      cost: 0.6,
    },
  },
  moveChance: {
    run: { base: 0.8, aggression: 0.6 },
    sweep: { base: 0.35, fear: 0.9 },
    charge: { base: 0.15, curiosity: 0.6 },
  },
  repeatChance: 0.25,
  comboChance: { calm: 0.15, aggressive: 0.4 },
  chargeMinDistance: 0.35,
  chargeEndDistance: 0.18,

  firstPause: [0.6, 1.3],
  pause: { calm: 2.8, aggressive: 1.3, range: 1 },

  speed: { base: 60, mobility: 60, aggression: 30 },
  swim: { base: 38, mobility: 28, tackSec: [0.9, 1.9] },
  tired: { swim: 0.7, drive: 0.45 },
  bySize: {
    speed: [0.45, 1.6],
    ramp: [5, 2.2],
    turn: [4.5, 2.4],
    dashTurn: [11, 5],
  },
  foreshortening: 0.7,
  heldShare: 0.55,
  runPullLoss: 0.85,
  chargePullGain: 0.4,
  lookAhead: 60,
  shoreMargin: 0.07,

  staminaSec: { base: 3, byStrength: 34 },
  staminaRestGain: 0.03,
  secondWind: 0.3,
  secondWindGain: { free: 0.06, reeled: 0.035 },
  secondWindPause: [0.3, 1],
  weariness: { perRest: 0.78, min: 0.3 },

  bolt: { distance: 0.16, minStamina: 0.4, minStrength: 0.25, pauseSec: 2 },
} as const;

export const TENSION = {
  reelingBase: 0.05,
  loadRate: 0.4,
  loadExponent: 0.8,
  temper: { calm: 0.4, aggressive: 0.6 },
  runMultiplier: 3,
  tiredMultiplier: 0.6,
  overloadGrowth: 3,
  maxRate: 1.4,
  runCeiling: 0.9,

  lightCeiling: { base: 0.2, perLoad: 2.4 },

  relaxRate: 2.2,
  releaseRate: 0.9,
  runDrag: { perLoad: 0.7, max: 0.6, perOverload: 1.2 },
  slackTension: 0.12,

  strainLimitSec: 1.6,
  strainLimitOverloadedSec: 1.4,
  strainRecovery: 1.5,
  overloadDamage: { perSec: 0.42, softness: 0.35 },

  escapeAccumulationRate: 15.0,
  escapeSlackRate: 30.0,
  escapeResetRate: 350.0,
  escapeGracePeriod: 0.8,
  escapeThreshold: 100,
} as const;

export const SNAG = {
  spinningAccumulationRate: 2.5,
  spinningSnagGracePeriod: 1.0,
  spinningSnagProbMultiplier: 0.04,
  spinningDecayRate: 0.5,

  floatOnBottomSnagChance: 0.04,
  feederOnBottomSnagChance: 0.08,
} as const;

export const SPINNING_LURE = {
  shoreBoundaryFraction: 0.99,

  referenceDepthM: 3,

  wobblerDiveSpeed: 0.15,
  wobblerFloatSpeed: 0.075,
  wobblerRunningDepth: { slow: 0.35, normal: 0.6, fast: 0.85 },

  vibrotailSinkSpeed: 0.25,

  spoonSinkSpeed: 0.3,

  generalRiseSpeed: 0.12,

  minDepth: 0.1,

  reelingPullSpeedBase: 10,
} as const;
