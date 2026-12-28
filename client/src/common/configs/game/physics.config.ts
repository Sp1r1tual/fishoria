import type {
  FightStyleType,
  IFightCharacter,
  IRigFeel,
  RigTypeType,
} from '@/common/types';

export const REELING_PHYSICS = {
  /**
   * Heavy fish come in slower: speed / (1 + loadSlowdown * load ^ exponent),
   * see FIGHT.load.
   */
  loadSlowdown: 1.5,
  loadSlowdownExponent: 0.7,
  tiredPullBonus: 0.5,
  /**
   * A skilled angler can land a fish up to this much above the limit of the
   * tackle, though it comes in slower: at the very edge only at this share of
   * the speed. A heavier one does not move at all and cannot be landed.
   */
  immovableOverload: 0.1,
  overloadPull: 0.6,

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
  /** A running fish does not pull evenly: it surges and eases off. */
  surge: { depth: 0.25, perSec: 1.8 },
  /** Holding a fish on its run tires it sooner, at the risk of a full bar. */
  heldRunCost: 1.5,
  runPullLoss: 0.85,
  chargePullGain: 0.4,
  lookAhead: 60,
  shoreMargin: 0.07,

  staminaSec: { base: 3, byStrength: 34 },
  staminaRestGain: 0.03,
  secondWind: 0.3,
  secondWindGain: { free: 0.06, reeled: 0.035 },
  secondWindPause: [0.3, 1],
  /** Each rest of an exhausted fish leaves it weaker for good. */
  weariness: { perRest: 0.78, min: 0.3, minSwim: 0.45 },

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
  /**
   * An exhausted fish lets itself be led: below this stamina reeling alone
   * does not fill the bar, unless the fish is too heavy.
   */
  tiredCeiling: { stamina: 0.3, value: 0.8 },

  relaxRate: 2.2,
  releaseRate: 0.9,
  /**
   * What a run puts on the bar while the reel is free. A strong fish takes it
   * into the red, one too heavy for the tackle fills it. This alone is safe:
   * see `strain`.
   */
  runDrag: { perLoad: 1, max: 0.9, perOverload: 4 },
  slackTension: 0.12,

  /**
   * Strain grows only while the player reels with a full bar, and nothing else
   * breaks the tackle or tears the hook out: the fish alone never does.
   */
  strainLimitSec: 1.6,
  /** Reeling against a run is worse: strain grows faster by this share. */
  runStrain: 0.5,
  strainRecovery: 1.5,
  /**
   * Tackle has no reserve left near its limit: from this share of it the
   * mistakes are forgiven less and less, down to these values at the limit.
   */
  nearLimit: { from: 0.7, strainLimitSec: 0.9, strainRecovery: 0.6 },
  /**
   * Tackle that is too weak remembers the mistakes: below `worn` it recovers
   * slowly. The rest heals at once, so a break always takes a while of reeling
   * with a full bar.
   */
  overloadStrain: { limitSec: 0.85, worn: 0.6, recovery: 0.02 },

  /**
   * A fish that cannot be moved must not hold the player forever: it shakes
   * the hook out on a run after this time.
   */
  immovableHoldSec: 12,

  escapeAccumulationRate: 15.0,
  escapeSlackRate: 30.0,
  escapeResetRate: 350.0,
  escapeGracePeriod: 0.8,
  escapeThreshold: 100,
} as const;

/** How the same fish feels on each tackle; 1 is the common value. */
export const RIG_FEEL: Record<RigTypeType, IRigFeel> = {
  // A long soft rod: it swallows the jerks and forgives, the fish circles.
  float: {
    strike: 0.15,
    reeling: 0.85,
    jerk: 1.6,
    release: 0.8,
    rest: 0,
    strainSec: 1.15,
    slack: 1,
    pull: 1,
    moves: { run: 0.85, sweep: 1.4, charge: 1 },
    moveSec: 1,
    pause: 1,
    nod: { speed: 0.7, power: 1 },
  },
  // A stiff rod and a hard strike: short frequent dashes, and a heavy lure
  // that is quickly shaken off on a slack line.
  spinning: {
    strike: 0.5,
    reeling: 1.15,
    jerk: 3.2,
    release: 1.4,
    rest: 0,
    strainSec: 0.9,
    slack: 1.5,
    pull: 1.05,
    moves: { run: 1.3, sweep: 1, charge: 1.2 },
    moveSec: 0.8,
    pause: 0.75,
    nod: { speed: 1.4, power: 1.5 },
  },
  // A strong rod and a sinker that keeps the line tight: long heavy pulls
  // towards the depth with real rests between them.
  feeder: {
    strike: 0.25,
    reeling: 0.95,
    jerk: 1.8,
    release: 0.7,
    rest: 0.1,
    strainSec: 1.1,
    slack: 0.6,
    pull: 0.95,
    moves: { run: 1.3, sweep: 0.6, charge: 0.6 },
    moveSec: 1.2,
    pause: 1.15,
    nod: { speed: 0.4, power: 1.3 },
  },
};

/**
 * How each kind of fish fights, times the common values. It is about the
 * manner only: how hard the fish pulls depends on its weight.
 */
export const FIGHT_STYLES: Record<FightStyleType, IFightCharacter> = {
  // Short sharp dashes one after another.
  dasher: {
    moves: { run: 1.4, sweep: 0.8, charge: 0.6 },
    moveSec: 0.65,
    pause: 0.6,
    combo: 1.6,
    speed: 1.15,
    vigour: 1,
    cost: 1,
  },
  // Long fast sweeps across the whole water.
  runner: {
    moves: { run: 0.6, sweep: 2.4, charge: 0.4 },
    moveSec: 1.4,
    pause: 1,
    combo: 1,
    speed: 1.3,
    vigour: 1,
    cost: 0.9,
  },
  // Long heavy pulls towards the depth and long rests between them.
  puller: {
    moves: { run: 2, sweep: 0.4, charge: 0.2 },
    moveSec: 1.7,
    pause: 1.35,
    combo: 0.4,
    speed: 0.8,
    vigour: 1,
    cost: 0.8,
  },
  // Rushes at the angler and turns back at once.
  dodger: {
    moves: { run: 1, sweep: 0.8, charge: 4 },
    moveSec: 0.85,
    pause: 0.8,
    combo: 2.2,
    speed: 1.1,
    vigour: 1,
    cost: 1,
  },
  // Comes in almost calmly and wakes up by the shore.
  sleeper: {
    moves: { run: 0.8, sweep: 1.2, charge: 0.6 },
    moveSec: 0.9,
    pause: 1.8,
    combo: 0.3,
    speed: 0.8,
    vigour: 0.55,
    cost: 0.4,
    change: {
      when: 'atShore',
      at: 0.4,
      style: {
        moves: { run: 1.8, sweep: 1, charge: 0 },
        moveSec: 1.1,
        pause: 0.45,
        combo: 2,
        speed: 1.25,
        vigour: 1,
        cost: 1,
      },
    },
  },
  // Gives all its strength at the start and soon gives up.
  fading: {
    moves: { run: 1.4, sweep: 1, charge: 0.4 },
    moveSec: 1.3,
    pause: 0.45,
    combo: 2,
    speed: 1.15,
    vigour: 1,
    cost: 1.1,
    change: {
      when: 'tired',
      at: 0.5,
      style: {
        moves: { run: 1, sweep: 1, charge: 1 },
        moveSec: 0.8,
        pause: 1.8,
        combo: 0.2,
        speed: 0.75,
        vigour: 0.6,
        cost: 1,
      },
    },
  },
};

/** Chances to lose the tackle when a fish gets off; a lure costs far more. */
export const ESCAPE_LOSS = {
  hookChance: 0.1,
  lureChance: 0.05,
  missedBaitChance: 0.5,
} as const;

export const SNAG = {
  /**
   * A lure settles in the weeds while it lies on the bottom, and catches there
   * when it is pulled off: per second lain and per second of that pull.
   */
  spinningRisk: 0.03,
  /** How fast it gets clean off the bottom, seconds lain per second. */
  spinningDecayRate: 1,
  spinningMaxRestSec: 10,

  /** The same for a lure that crawls along the bottom, per second. */
  spinningDragRisk: 0.004,

  floatOnBottomSnagChance: 0.04,
  feederOnBottomSnagChance: 0.08,
} as const;

export const SPINNING_LURE = {
  shoreBoundaryFraction: 0.99,

  referenceDepthM: 3,

  wobblerDiveSpeed: 0.35,
  wobblerFloatSpeed: 0.075,
  wobblerRunningDepth: { slow: 0.35, normal: 0.6, fast: 0.85 },

  vibrotailSinkSpeed: 0.25,

  spoonSinkSpeed: 0.3,

  /**
   * A pull lifts a sinking lure off the bottom at once to the height of a hop,
   * in shares of the depth scale, and it goes over a rising bottom at that
   * height. Then it only rises slowly.
   */
  liftSpeed: 0.6,
  hopHeightM: 0.35,
  generalRiseSpeed: 0.12,

  /** A long slow pull lets the lure down again, and it crawls. */
  dragAfterSec: 1.2,

  minDepth: 0.1,

  reelingPullSpeedBase: 10,
} as const;
