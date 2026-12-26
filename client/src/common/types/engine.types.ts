import type { TimeOfDayType, RetrieveSpeedType } from './index';

export type GamePhaseType =
  | 'idle'
  | 'casting'
  | 'waiting'
  | 'bite'
  | 'reeling'
  | 'caught'
  | 'broken'
  | 'escaped'
  | 'snagged';

export interface ILakeSceneCallbacks {
  onTensionChange: (
    tension: number,
    broken: boolean,
    isOverloaded?: boolean,
    escapeProgress?: number,
    /** The fish runs: it takes line whatever the player does. */
    isFishPulling?: boolean,
    /** 0–1: how close the hook is to tearing out. */
    strain?: number,
  ) => void;
  onDepthChange: (depthM: number) => void;
  onBite: () => void;
  onCatch: (result: import('./mechanics.types').CatchResultType) => void;
  onLineBroke: (lostMeters: number, type?: 'line' | 'hook') => void;
  onGearBroke: (type?: 'rod' | 'reel') => void;
  onPhaseChange: (
    phase: GamePhaseType,
    wasHooked?: boolean,
    isScaredAway?: boolean,
    escapeReason?: import('./mechanics.types').EscapeReasonType,
  ) => void;
  onBiteProgress: (progress: number) => void;
  onSnagStart?: () => void;
  onSnagEnd?: (success: boolean) => void;
  onCast?: () => void;
  onHookFish?: () => void;
  onPlayerReeling?: (isReeling: boolean) => void;
  onTimeOfDayChange?: (tod: TimeOfDayType) => void;
  onGroundbaitExpired?: () => void;
  /** Whether this player may look under the water; without it nobody may. */
  canDebug?: () => boolean;
  onDebugToggle?: (visible: boolean) => void;
  onEchoSounderToggle?: (visible: boolean) => void;
  onGearDamaged?: (rodDamage: number, reelDamage: number) => void;
  onCastError?: (msgId: string) => void;
  onResetCast?: (phase: GamePhaseType) => void | boolean;
  onInterest?: (isSpinning: boolean) => void;
  onLureDepthChange?: (depthM: number, groundDepthM: number) => void;
  /** Something the player should know now: see the `hints` texts. */
  onHint?: (hint: SceneHintType) => void;
}

/** `run`: the fish runs; the rest: why nobody can bite here. */
export type SceneHintType = 'run' | 'depth' | 'bait' | 'place';

export interface IScene {
  init(
    stage: import('pixi.js').Container,
    app: import('pixi.js').Application,
  ): Promise<void>;
  update(deltaTime: number): void;
  resize(width: number, height: number): void;
  destroy(): void;
}

export interface IVec2 {
  x: number;
  y: number;
}

/** What makes a bite more or less likely: 1 changes nothing. */
export interface IBiteFactors {
  depth: number;
  bait: number;
  time: number;
  weather: number;
  groundbait: number;
  rig: number;
}

/** The place under the pointer, with the likeliest fish first. */
export interface IDebugPlace {
  depthM: number;
  /** Where the bait would be here. */
  baitDepthM: number;
  fish: {
    speciesId: string;
    /** Per second. */
    chance: number;
    depthRange: { min: number; max: number };
    factors: IBiteFactors;
  }[];
}

export interface IDebugReadings {
  phase: GamePhaseType;
  /** The four below are percents. */
  bite: number;
  tension: number;
  escape: number;
  snag: number;
  /** Of the bait, and of the bottom under it; null before the cast. */
  bait: { depthM: number; groundDepthM: number } | null;
}

export type GameUiEventMap = {
  tension: {
    value: number;
    isOverloaded?: boolean;
    escapeProgress?: number;
    isFishPulling?: boolean;
    strain?: number;
  };
  bite: number;
  depth: number;
  lureDepth: {
    depth: number;
    groundDepth: number;
    x?: number;
    canvasWidth?: number;
  };
  debug: boolean;
  echoSounder: boolean;
  snagStart: null;
  snagEnd: boolean;
  retrieveSpeed: RetrieveSpeedType;
  phase: GamePhaseType;
  timeUpdate: { hour: number; mode: 'real' | 'game' };
  playerReeling: boolean;
};
