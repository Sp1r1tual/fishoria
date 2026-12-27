import type {
  ILureRhythm,
  IRetrieveStyle,
  LureRhythmType,
  LureTypeType,
} from '@/common/types';

export const BITE_DETECTION = {
  verticalGapPenaltyFactor: 2.5,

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
  },
} as const;

/** How predators follow a lure; the style of each is in FISH_SPECIES. */
export const LURE_FOLLOW = {
  usualStyle: { rhythm: 'stopGo', speed: 'normal' } as IRetrieveStyle,
  /**
   * The seconds of one pull and of one pause the fish likes, the interest they
   * bring per second, the chance of a strike per second when it is keen, and
   * how readily the fish comes to a lure that is pulled or sinks by itself.
   */
  rhythms: {
    /** Chases what flees: long pulls, strikes on the move. */
    steady: {
      move: [1.5, 7],
      pause: [0, 0.7],
      gain: { move: 0.2, pause: 0 },
      strike: { move: 1.2, pause: 0.2 },
      contact: { move: 1, pause: 0.15 },
    },
    /** Hits what stops for a moment. */
    stopGo: {
      move: [0.7, 2.5],
      pause: [0.3, 1.5],
      gain: { move: 0.22, pause: 0.2 },
      strike: { move: 0.35, pause: 1.6 },
      contact: { move: 1, pause: 0.5 },
    },
    /** Picks up what falls: short pulls, long pauses. */
    jig: {
      move: [0.3, 1.3],
      pause: [0.7, 2.8],
      gain: { move: 0.25, pause: 0.18 },
      strike: { move: 0.15, pause: 1.3 },
      contact: { move: 0.7, pause: 1 },
    },
    /** Falls for a hurt fish: jerks one after another. */
    twitch: {
      move: [0.1, 0.5],
      pause: [0.1, 0.6],
      gain: { move: 0.2, pause: 0.2 },
      strike: { move: 0.4, pause: 1.4 },
      contact: { move: 1, pause: 0.9 },
    },
    /** Follows what crawls: long pulls along the bottom. */
    drag: {
      move: [2, 12],
      pause: [0, 1.5],
      gain: { move: 0.2, pause: 0 },
      strike: { move: 1, pause: 0.5 },
      contact: { move: 1, pause: 0 },
    },
  } satisfies Record<LureRhythmType, ILureRhythm>,
  /** Some retrieves are made for one lure; 1 for the rest. */
  lureFit: {
    twitch: { spoon: 0.5, vibrotail: 0.5 },
    drag: { spoon: 0.7 },
  } as Partial<Record<LureRhythmType, Partial<Record<LureTypeType, number>>>>,
  /** By how many steps the speed differs from the one the fish likes. */
  speedFit: [1, 0.5, 0.15],
  wrongSpeed: 0.08,
  tooLong: 0.45,
  outOfReach: 0.4,
  /** A lure that is to crawl but has not yet come down to the bottom. */
  offBottom: 0.05,
  hastyPenalty: 0.15,
  initialInterest: { min: 0.25, range: 0.2 },
  strikeInterest: 0.75,
  /** Some do not follow at all and strike as soon as they see the lure. */
  strikeAtOnce: { base: 0.15, aggression: 0.3 },
} as const;

/** What happens after a strike at a lure. */
export const LURE_STRIKE = {
  /** The time to press the reel anew before the fish spits the lure out. */
  windowSec: { min: 1, range: 0.5 },
  /** Nobody answers sooner: such a press belongs to the retrieve. */
  reactionSec: 0.2,
  /**
   * Pulls and rests up to this long are twitching. Then a press alone tells
   * nothing, and the reel has to be held longer than that to set the hook.
   */
  twitchSec: 0.45,
  holdSec: 0.5,
  /** The hook sits surely in this first share of the time, then worse. */
  sureShare: 0.5,
  lateChance: 0.5,
  /** Without a strike, on a tight line only. */
  selfHookChance: 0.12,
  /** A fish that missed may come after the same lure again. */
  returnChance: 0.5,
  returnInterest: 0.5,
} as const;

export const FISH_AI = {
  biteTimeoutBase: 3.0,
  biteTimeoutRange: 7.0,
} as const;

/**
 * How far above the bottom, in metres, such fish still take the bait at full
 * (near), where they stop to care (far) and what is left of the chance there.
 */
export const BOTTOM_LAYERS = {
  bottom: { near: 0.25, far: 0.9, rest: 0 },
  nearBottom: { near: 0.5, far: 1.5, rest: 0.3 },
} as const;

/**
 * What is left of the chance on the very bottom for fish of the open water,
 * and how far above it, in metres, they take the bait at full. In shallow
 * water that is the middle of the depth.
 */
export const OPEN_WATER = { onBottom: 0.25, fullM: 0.4 } as const;

export const POPULATION = {
  lowDepthPenalty: 3.0,
  highDepthPenalty: 0.8,
} as const;
