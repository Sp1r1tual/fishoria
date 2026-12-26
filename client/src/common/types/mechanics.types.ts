import type { IFishSpeciesConfig, RigTypeType } from './index';

export type GearPartType = 'rod' | 'reel' | 'line' | 'hook';

export type EscapeReasonType = 'slack' | 'strain';

export interface ITensionState {
  value: number;
  strain: number;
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
  load: number;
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
