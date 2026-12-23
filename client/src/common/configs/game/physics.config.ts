/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * REELING, TENSION & LURE PHYSICS CONFIG
 * ═══════════════════════════════════════════════════════════════════════════════
 */

export const REELING_PHYSICS = {
  /**
   * Heavy fish come in slower: speed / (1 + loadSlowdown * load ^ exponent),
   * where load is the fish weight against the weakest piece of tackle.
   */
  loadSlowdown: 1.5,
  loadSlowdownExponent: 0.7,
  /** A tired fish hardly resists */
  tiredPullBonus: 0.3,

  /** Seconds for the reel to gain speed and to stop */
  reelSpinUpSec: 0.35,
  reelSpinDownSec: 0.15,

  /** Pixels-per-second base scale */
  pullSpeedScale: 65.0,
  /** Absolute minimum pixels-per-second pull guarantee even with terrible gear */
  minPullSpeed: 15.0,
  shoreBoundaryPx: 4,
  /** Base height for UI scaling calculations */
  referenceHeight: 800,

  /** Side movement speed multiplier during fight */
  sideMovementSpeedMult: 0.7,
} as const;

/** Runs, rests and tiredness of a hooked fish. */
export const FIGHT = {
  /** Fish lighter than this share of the tackle's limit never run */
  minRunLoad: 0.15,

  /** Calm seconds after the hook-up */
  firstRest: { min: 0.8, range: 0.8 },
  /** Seconds between runs: a calm fish waits longer than an aggressive one */
  rest: { calm: 3.6, aggressive: 1.8, range: 1.2 },
  /** Seconds of a run: longer for a mobile fish */
  run: { base: 0.7, mobility: 0.6, range: 0.4 },

  /** Runs build up and fade this fast (per second), so they can be felt */
  runRampPerSec: 3.5,
  /** Weakest and freshest run, by stamina */
  runPowerTired: 0.45,

  /** Speed of a run, px/s at the reference height: base + traits */
  runSpeed: { base: 26, mobility: 58, aggression: 32 },
  /** Share of that speed when the player holds the line */
  runSpeedAgainstReel: 0.45,
  /** Share of the reel's pull lost at the peak of a run */
  runPullLoss: 0.85,

  /** Seconds of pulling that tire the fish out: base + perLoad * load */
  staminaSec: { base: 5, perLoad: 11, maxLoad: 1.5 },
  /** Runs tire more */
  staminaRunCost: 1.6,
  /** Strength a fish left alone gets back, per second */
  staminaRestGain: 0.03,
  /**
   * A fish without strength rests until it has this much of it again, then it
   * can run. Resting on a line that is being reeled in takes longer.
   */
  secondWind: 0.3,
  secondWindGain: { free: 0.06, reeled: 0.035 },
  /** The first run after such a rest starts soon */
  secondWindPause: { min: 0.3, range: 0.7 },
  /** Every such rest leaves the runs this much weaker, but not below `min` */
  weariness: { perRest: 0.78, min: 0.3 },

  /**
   * Between runs the fish does not hang still, px/s at the reference height:
   * it swims from side to side, and away from the shore on a free line.
   */
  cruise: { side: 8, sideMobility: 14, away: 6, awayMobility: 8 },
  /** Share of that speed for a fish that has no strength left */
  cruiseTired: 0.45,

  /** The last run, when a strong fish sees the shore (share of the water) */
  shoreRunDistance: 0.16,
  shoreRunMinLoad: 0.3,
  shoreRunSec: 0.9,
} as const;

export const TENSION = {
  /** Tension per second while reeling: base + load ^ exponent * loadRate * temper */
  reelingBase: 0.05,
  loadRate: 0.4,
  loadExponent: 0.8,
  /** Temper: calm + aggression * aggressive */
  temper: { calm: 0.4, aggressive: 0.6 },
  /** Reeling against a run */
  runMultiplier: 3,
  /** Reeling in a fish that has no strength left */
  tiredMultiplier: 0.6,
  /** Above the limit of the tackle the rate grows by this per unit of load */
  overloadGrowth: 3,
  /** Even the heaviest fish leaves time to let the reel go */
  maxRate: 1.4,
  /**
   * A run alone stretches the line only up to here, the drag of the reel lets
   * go the rest. Only the player's own reeling takes it further.
   */
  runCeiling: 0.9,

  /**
   * A light fish cannot stretch the line: highest tension = base + load * perLoad.
   * Anything under a third of the tackle's limit can be reeled in without care.
   */
  lightCeiling: { base: 0.2, perLoad: 2.4 },

  /** Tension drop rate when player is relaxing */
  relaxRate: 2.2,
  /** Tension drop rate when the player just stops reeling */
  releaseRate: 0.9,
  /** Tension the running fish keeps on a free line: min(max, load * perLoad) */
  runDrag: { perLoad: 0.5, max: 0.6 },

  /**
   * Seconds of reeling at full tension before the hook tears out, or before
   * the tackle breaks when the fish is far too heavy for it
   */
  strainLimitSec: 1.6,
  strainLimitOverloadedSec: 1.4,
  strainLimitBreakSec: 1.5,
  /** How fast the hook hold recovers, against the same limit */
  strainRecovery: 1.5,

  /** Escape progress: accumulation rate per second (inactive) – target ~8s to escape */
  escapeAccumulationRate: 15.0,
  /** Escape progress: reset rate per second (active interaction) */
  escapeResetRate: 350.0,
  /** Escape progress: minimum inactive time before accumulation starts (seconds) */
  escapeGracePeriod: 0.8,
  /** Escape threshold */
  escapeThreshold: 100,

  /** Above this load (weight / maxWeight) the tackle breaks, not the hook hold */
  breakLoad: 1.15,
} as const;

export const SNAG = {
  /** Spinning snag: accumulation speed when dragging on the bottom */
  spinningAccumulationRate: 2.5,
  /** Spinning snag: seconds of dragging before snag rolls start */
  spinningSnagGracePeriod: 1.0,
  /** Spinning snag: probability multiplier (per tick, normalized) */
  spinningSnagProbMultiplier: 0.04,
  /** Spinning snag: decay rate when not dragging */
  spinningDecayRate: 0.5,

  /** Static snag chance for float rig on bottom */
  floatOnBottomSnagChance: 0.04,
  /** Static snag chance for feeder rig on bottom */
  feederOnBottomSnagChance: 0.08,
} as const;

export const SPINNING_LURE = {
  /** Shore boundary: fraction of canvas height (lure stops here) */
  shoreBoundaryFraction: 0.99,

  /** The speeds below suit a lake this deep; deeper ones scale them up (meters) */
  referenceDepthM: 3,

  /** Wobbler dive speed when reeling (depth per second multiplier) */
  wobblerDiveSpeed: 0.15,
  /** Wobbler float speed when idle (depth per second) */
  wobblerFloatSpeed: 0.075,
  /** A wobbler works at its own depth (share of the depth here), not on the bottom */
  wobblerRunningDepth: { slow: 0.35, normal: 0.6, fast: 0.85 },

  /** Vibrotail sink speed when idle (depth per second) */
  vibrotailSinkSpeed: 0.25,

  /** Spoon sink speed when idle (depth per second) */
  spoonSinkSpeed: 0.3,

  /** General rise speed when reeling (non-wobbler, depth per second multiplier) */
  generalRiseSpeed: 0.12,

  /** Minimum depth (meters) */
  minDepth: 0.1,

  /** Reeling pull speed multiplier (visual movement) */
  reelingPullSpeedBase: 10,
} as const;
