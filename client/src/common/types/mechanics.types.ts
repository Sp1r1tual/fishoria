import type { IFishSpeciesConfig, RigTypeType } from './index';

export type GearPartType = 'rod' | 'reel' | 'line' | 'hook';

/** The first three are of a hooked fish, the rest of a missed bite. */
export type EscapeReasonType = 'slack' | 'strain' | 'heavy' | 'late' | 'weak';

export interface ITensionState {
  value: number;
  strain: number;
  isBroken: boolean;
  brokenGearType?: GearPartType;
  isEscaped?: boolean;
  escapeReason?: EscapeReasonType;
  isOverloaded?: boolean;
  escapeProgress: number;
}

export interface IRigFeel {
  /** Tension at the moment the fish is hooked. */
  strike: number;
  /** How fast reeling loads the rod. */
  reeling: number;
  /** How fast a running fish loads it, share of the bar per second. */
  jerk: number;
  /** How fast the rod straightens, share of the bar per second. */
  release: number;
  /** Tension of a free line. */
  rest: number;
  strainSec: number;
  slack: number;
  pull: number;
  moves: Record<'run' | 'sweep' | 'charge', number>;
  moveSec: number;
  pause: number;
  nod: { speed: number; power: number };
}

export interface ITensionUpdateParams {
  current: ITensionState;
  feel: IRigFeel;
  fishAggression: number;
  load: number;
  /** The weight of the fish in shares of what the weakest part holds. */
  tackleShare: number;
  weakestGear: GearPartType;
  runPower: number;
  slackPower: number;
  stamina: number;
  timeHooked: number;
  playerReeling: boolean;
  playerRelaxing: boolean;
  deltaTime: number;
}

export interface ICastTarget {
  pixelX: number;
  pixelY: number;
  normalizedX: number;
  normalizedY: number;
}

interface ICatchBase {
  weight: number;
  length: number;
  baitUsed: string;
  method: RigTypeType;
  lakeId: string;
  lakeName: string;
  rodDamage?: number;
  reelDamage?: number;
}

export interface IFishCatch extends ICatchBase {
  type: 'fish';
  species: IFishSpeciesConfig;
  tackleStrengthExceeded?: boolean;
}

export interface ITrashCatch extends ICatchBase {
  type: 'trash';
  name: string;
  description: string;
}

export type CatchResultType = IFishCatch | ITrashCatch;

export interface IReelingResult {
  tension: ITensionState;
  accumRodWear: number;
  accumReelWear: number;
  hookX: number;
  hookY: number;
  newPhase: import('./engine.types').GamePhaseType | null;
  catchResult: CatchResultType | null;
}

export interface ISpinningLureState {
  hookX: number;
  hookY: number;
  castX: number;
  castY: number;
  currentLureDepthM: number;
  groundDepthM: number;
  reachedShore: boolean;
}
