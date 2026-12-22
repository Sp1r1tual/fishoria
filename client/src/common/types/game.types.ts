import type {
  GamePhaseType,
  CatchResultType,
  GroundbaitTypeType,
} from './index';

export interface ILossEvent {
  reason: 'tension' | 'bite' | 'escape' | 'strain' | 'snag';
  itemNames: string[];
  lostMeters?: number;
}

export type WeatherType = 'clear' | 'cloudy' | 'rain';

export type RetrieveSpeedType = 'slow' | 'normal' | 'fast';

/** A mix that is in the water, which is not always the one picked for later. */
export interface IThrownGroundbait {
  id: GroundbaitTypeType;
  /** It works only on the lake it was thrown into. */
  lakeId: string;
  /** Absolute game time, see TimeManager.getGameTimeHours(). */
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
  lastWeatherUpdateHour: number | null;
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
  sizeRank?: 'small' | 'good' | 'trophy';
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
