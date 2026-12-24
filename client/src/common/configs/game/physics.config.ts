/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * REELING, TENSION & LURE PHYSICS CONFIG
 * ═══════════════════════════════════════════════════════════════════════════════
 */

export const REELING_PHYSICS = {
  /**
   * Heavy fish come in slower: speed / (1 + loadSlowdown * load ^ exponent),
   * see FIGHT.load.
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
} as const;

/** What a hooked fish does, how strongly and for how long. */
export const FIGHT = {
  /**
   * The strength of a fish comes from its weight alone, 0–1. Every tenfold
   * weight adds the same: 0.1 kg – 0, 1 kg – a third, 100 kg – 1.
   */
  strength: { weakestKg: 0.1, tenfolds: 3 },
  /**
   * How hard the fish is on the line: base + strength * byStrength. Strong
   * tackle does not make it weaker. Near the limit of the tackle its share of
   * that limit counts instead, and above 1 the fish is too heavy.
   */
  load: { base: 0.08, byStrength: 0.8 },
  /** Weaker fish (under a quarter of a kilo) only dart about */
  minMoveStrength: 0.13,

  /**
   * The strong moves. `sec` – how long it lasts, `perStrength` adds to it;
   * `speed` – share of the full speed; `pull` – how hard it pulls the line;
   * `cost` – how many times faster the fish gets tired.
   */
  moves: {
    /** Straight away from the shore: give it line */
    run: { sec: [0.7, 1.2], perStrength: 0.8, speed: 1, pull: 1, cost: 1.6 },
    /** A wide arc aside: it can be reeled in, but the line tightens faster */
    sweep: {
      sec: [1.1, 1.9],
      perStrength: 0.8,
      speed: 1.15,
      pull: 0.4,
      cost: 1.2,
    },
    /** Back to the angler: the line hangs, take it in */
    charge: {
      sec: [0.9, 1.5],
      perStrength: 0.4,
      speed: 0.8,
      pull: 0,
      cost: 0.6,
    },
  },
  /** How often a species makes a move: base + its traits */
  moveChance: {
    run: { base: 0.8, aggression: 0.6 },
    sweep: { base: 0.35, fear: 0.9 },
    charge: { base: 0.15, curiosity: 0.6 },
  },
  /** The move it has just made is this much less likely */
  repeatChance: 0.25,
  /** Chance to go into the next move at once, by aggression */
  comboChance: { calm: 0.15, aggressive: 0.4 },
  /** A fish does not swim to the angler when it is closer than this */
  chargeMinDistance: 0.35,
  chargeEndDistance: 0.18,

  /** Calm seconds after the hook-up */
  firstPause: [0.6, 1.3],
  /** Seconds between the moves: a calm fish waits longer */
  pause: { calm: 2.8, aggressive: 1.3, range: 1 },

  /** Full speed of a move, px/s at the reference height: base + traits */
  speed: { base: 60, mobility: 60, aggression: 30 },
  /**
   * Between the moves it never hangs still, it tacks from side to side: px/s
   * and seconds on one tack.
   */
  swim: { base: 38, mobility: 28, tackSec: [0.9, 1.9] },
  /** Share of the speed and of the drive left without strength */
  tired: { swim: 0.7, drive: 0.45 },
  /**
   * The weakest and the strongest fish. Small ones are quick and jerky, big
   * ones gather way and turn slowly, but then they are hard to stop.
   */
  bySize: {
    /** Times the full speed of a move */
    speed: [0.45, 1.6],
    /** How fast a move builds up and fades, per second */
    ramp: [5, 2.2],
    /** Turns of a swimming and of a dashing fish, radians per second */
    turn: [4.5, 2.4],
    dashTurn: [11, 5],
  },
  /** Water is seen at an angle: ways to and from the shore look shorter */
  foreshortening: 0.7,
  /** Share of its way from the shore that a held line takes from a dash */
  heldShare: 0.55,
  /** Share of the reel's pull lost at the peak of a run */
  runPullLoss: 0.85,
  /** ...and added when the fish swims to the angler */
  chargePullGain: 0.4,
  /** It turns along the bank that is this close, px at the reference height */
  lookAhead: 60,
  /** ...and does not come closer to the shore on its own (share of canvas) */
  shoreMargin: 0.07,

  /** Seconds of pulling that tire the fish out: base + strength * byStrength */
  staminaSec: { base: 3, byStrength: 34 },
  /** Strength a fish left alone gets back, per second */
  staminaRestGain: 0.03,
  /**
   * A fish without strength rests until it has this much of it again. Resting
   * on a line that is being reeled in takes longer.
   */
  secondWind: 0.3,
  secondWindGain: { free: 0.06, reeled: 0.035 },
  /** The first move after such a rest starts soon */
  secondWindPause: [0.3, 1],
  /** Every such rest leaves the moves this much weaker, but not below `min` */
  weariness: { perRest: 0.78, min: 0.3 },

  /**
   * A fish that sees the shore (share of the water) and still has strength
   * dashes away from it: it has to be tired out before it can be landed.
   */
  bolt: { distance: 0.16, minStamina: 0.4, minStrength: 0.25, pauseSec: 2 },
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
   * A fish under a kilo can be reeled in without care.
   */
  lightCeiling: { base: 0.2, perLoad: 2.4 },

  /** Tension drop rate when player is relaxing */
  relaxRate: 2.2,
  /** Tension drop rate when the player just stops reeling */
  releaseRate: 0.9,
  /**
   * Tension the running fish keeps on a free line: min(max, load * perLoad).
   * Above the limit of the tackle `perOverload` is added to it.
   */
  runDrag: { perLoad: 0.7, max: 0.6, perOverload: 1.2 },
  /** Tension of a line that is taken in while the fish swims to the angler */
  slackTension: 0.12,

  /**
   * Seconds of reeling at full tension before the hook tears out, or before
   * the tackle breaks when the fish is too heavy for it
   */
  strainLimitSec: 1.6,
  strainLimitOverloadedSec: 1.4,
  /** How fast the hook hold recovers, against the same limit */
  strainRecovery: 1.5,
  /**
   * A fish above the limit tears the tackle with every run, even on a free
   * line, and that does not heal: up to `perSec` a second. The smaller
   * `softness`, the sooner a little extra weight means the worst.
   */
  overloadDamage: { perSec: 0.42, softness: 0.35 },

  /** Escape progress: accumulation rate per second (inactive) – target ~8s to escape */
  escapeAccumulationRate: 15.0,
  /** ...when the fish swims to the angler and the line hangs */
  escapeSlackRate: 30.0,
  /** Escape progress: reset rate per second (active interaction) */
  escapeResetRate: 350.0,
  /** Escape progress: minimum inactive time before accumulation starts (seconds) */
  escapeGracePeriod: 0.8,
  /** Escape threshold */
  escapeThreshold: 100,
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
