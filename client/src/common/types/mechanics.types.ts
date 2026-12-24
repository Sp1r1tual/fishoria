import type { IFishSpeciesConfig, RigTypeType } from './index';

export type GearPartType = 'rod' | 'reel' | 'line' | 'hook';

/** Why a hooked fish got off: a slack line or too much pulling. */
export type EscapeReasonType = 'slack' | 'strain';

export interface ITensionState {
  value: number;
  /** 0–1: at 1 the hook tears out, or the tackle breaks. */
  strain: number;
  /** 0–1: strain from a too heavy fish that never goes away. */
  damage: number;
  isBroken: boolean;
  brokenGearType?: GearPartType;
  isEscaped?: boolean;
  escapeReason?: EscapeReasonType;
  isOverloaded?: boolean;
  escapeProgress: number;
}

export interface ITensionUpdateParams {
  current: ITensionState;
  fishAggression: number;
  /** How hard the fish is on the line; above 1 it is too heavy, see `getLoad`. */
  load: number;
  /** What gives way first. */
  weakestGear: GearPartType;
  /** 0–1: how hard the fish pulls the line right now. */
  runPower: number;
  /** 0–1: how fast it swims to the angler, the line hangs. */
  slackPower: number;
  /** 0–1: how much strength the fish has left. */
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

export interface IFishCatch {
  type: 'fish';
  species: IFishSpeciesConfig;
  weight: number;
  length: number;
  baitUsed: string;
  method: RigTypeType;
  lakeId: string;
  lakeName: string;
  rodDamage?: number;
  reelDamage?: number;
  tackleStrengthExceeded?: boolean;
}

export interface ITrashCatch {
  type: 'trash';
  name: string;
  description: string;
  weight: number;
  length: number;
  baitUsed: string;
  method: RigTypeType;
  lakeId: string;
  lakeName: string;
  rodDamage?: number;
  reelDamage?: number;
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
