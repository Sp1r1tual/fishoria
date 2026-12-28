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
    isFishPulling?: boolean,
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
    escapeReason?: import('./mechanics.types').EscapeReasonType,
  ) => void;
  onSnagStart?: () => void;
  onSnagEnd?: (success: boolean) => void;
  onCast?: () => void;
  onHookFish?: (weight: number) => void;
  onPlayerReeling?: (isReeling: boolean) => void;
  onTimeOfDayChange?: (tod: TimeOfDayType) => void;
  onGroundbaitExpired?: () => void;
  canDebug?: () => boolean;
  onDebugToggle?: (visible: boolean) => void;
  onEchoSounderToggle?: (visible: boolean) => void;
  onGearDamaged?: (rodDamage: number, reelDamage: number) => void;
  onCastError?: (msgId: string) => void;
  onResetCast?: (phase: GamePhaseType) => void | boolean;
  onLureDepthChange?: (depthM: number, groundDepthM: number) => void;
  onHint?: (hint: SceneHintType) => void;
}

export type SceneHintType =
  | 'run'
  | 'depth'
  | 'bait'
  | 'place'
  | 'strikeLate'
  | 'strikeWeak'
  | 'strikeShort'
  | 'lureDepth'
  | 'lureFaster'
  | 'lureSlower'
  | 'lureLongReel'
  | 'lureLongPause'
  | 'lureHasty';

export interface IScene {
  init(
    stage: import('pixi.js').Container,
    app: import('pixi.js').Application,
  ): Promise<void>;
  update(deltaTime: number): void;
  /** Only when the frame will be seen: the time goes on without it too. */
  beforeRender(): void;
  resize(width: number, height: number): void;
  destroy(): void;
}

export interface IVec2 {
  x: number;
  y: number;
}

export interface IBiteFactors {
  depth: number;
  bait: number;
  time: number;
  weather: number;
  groundbait: number;
  rig: number;
}

export interface IDebugPlace {
  depthM: number;
  baitDepthM: number;
  fish: {
    speciesId: string;
    chance: number;
    depthRange: { min: number; max: number };
    factors: IBiteFactors;
  }[];
}

export interface IDebugReadings {
  phase: GamePhaseType;
  bite: number;
  tension: number;
  escape: number;
  snag: number;
  bait: { depthM: number; groundDepthM: number } | null;
}

export interface IScreenPoint {
  x: number;
  y: number;
}

/** The tackle in the pixels of the lake; `rig` is what lies on the water. */
export interface ITacklePlace {
  base: IScreenPoint;
  tip: IScreenPoint;
  rig: IScreenPoint | null;
}

export type GameUiEventMap = {
  tension: {
    value: number;
    isOverloaded?: boolean;
    escapeProgress?: number;
    isFishPulling?: boolean;
    strain?: number;
  };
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
  escaped: import('./mechanics.types').EscapeReasonType;
  timeUpdate: { hour: number; mode: 'real' | 'game' };
  playerReeling: boolean;
};
