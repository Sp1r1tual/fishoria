import type {
  GamePhaseType,
  CatchResultType,
  GroundbaitTypeType,
} from './index';

export interface ILossEvent {
  reason:
    | 'tension'
    | 'bite'
    | 'escape'
    | 'strain'
    | 'heavy'
    | 'late'
    | 'weak'
    | 'hook'
    | 'snag';
  itemNames: string[];
  lostMeters?: number;
  overload?: IOverload;
}

/** The fish was too heavy: its weight and what the weakest part holds. */
export interface IOverload {
  weight: string;
  limit: number;
  item: string;
}

export type WeatherType = 'clear' | 'cloudy' | 'rain';

export type RetrieveSpeedType = 'slow' | 'normal' | 'fast';

export interface IThrownGroundbait {
  id: GroundbaitTypeType;
  lakeId: string;
  expiresAt: number;
}

export interface IGameState {
  currentLakeId: string | null;
  phase: GamePhaseType;
  tension: number;
  isBroken: boolean;
  depthMeters: number;
  xpGain?: number;
  rodDamage?: number;
  reelDamage?: number;
  maxWeight?: number;
  thrownGroundbait: IThrownGroundbait | null;
  lastCatch: CatchResultType | null;
  lossEvent: ILossEvent | null;
  weather: WeatherType;
  weatherForecast: WeatherType[];
  baseDepth: number;
}

export interface ICatchFishPayload {
  speciesId: string;
  speciesName: string;
  weight: number;
  length: number;
  lakeId: string;
  lakeName: string;
  baitUsed: string;
  method: string;
  xpGain?: number;
  rodDamage?: number;
  reelDamage?: number;
  maxWeight?: number;
  isReleased?: boolean;
  tackleStrengthExceeded?: boolean;
}

export interface IBreakGearPayload {
  type: 'rod' | 'reel' | 'line' | 'hook' | 'bait';
  baitId?: string;
  lostMeters?: number;
  rodDamage?: number;
  reelDamage?: number;
}
