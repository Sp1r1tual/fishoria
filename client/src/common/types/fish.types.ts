import type { BaitTypeType, GroundbaitTypeType, WeatherType } from './index';

export interface IFishBehaviorTraits {
  aggression: number;
  curiosity: number;
  fear: number;
  mobility: number;
}

export interface IActivityByTimeOfDay {
  morning: number;
  day: number;
  evening: number;
  night: number;
}

export type LureRhythmType = 'steady' | 'stopGo' | 'jig' | 'twitch' | 'drag';

/** How a predator likes the lure to be led. */
export interface IRetrieveStyle {
  rhythm: LureRhythmType;
  speed: import('./game.types').RetrieveSpeedType;
  /** How many of the fish like it; all of them by default. */
  share?: number;
}

/**
 * Where the fish keeps: on the bottom, not far from it, or in the open water
 * above any depth. Without a layer it only has a range of depths.
 */
export type WaterLayerType = 'bottom' | 'nearBottom' | 'open';

interface IPullAndPause {
  move: number;
  pause: number;
}

export interface ILureRhythm {
  move: readonly [number, number];
  pause: readonly [number, number];
  gain: IPullAndPause;
  strike: IPullAndPause;
  contact: IPullAndPause;
}

export interface IFishSpeciesConfig {
  id: string;
  name: string;
  description: string;
  weightRange: { min: number; max: number };
  activityByTimeOfDay: IActivityByTimeOfDay;
  activityByWeather: Record<WeatherType, number>;
  preferredBaits: BaitTypeType[];
  preferredGroundbait: GroundbaitTypeType;

  behavior: IFishBehaviorTraits;
  color: number;
  imageUrl: string;
  layer?: WaterLayerType;
  isPredator?: boolean;
  priceMultiplier: number;
  /** The main one first. */
  retrieves?: IRetrieveStyle[];
  lureMultipliers?: Partial<
    Record<import('./gear.types').LureTypeType, number>
  >;
}

export interface IUpdateContext {
  deltaTime: number;
  canvasWidth: number;
  canvasHeight: number;
  waterBoundaryY: number;
  baitPosition: { x: number; y: number } | null;
  baitDepth: number;
  timeOfDay: string;
  weather: WeatherType;
  obstacles: Array<{ x: number; y: number; radius: number }>;
  playerReeling?: boolean;
  isAnyFishHooked?: boolean;
  lakeMaxDepth: number;
  getDepthAt: (nx: number, ny: number) => number;
  timeSinceCast: number;
  baitType?: string;
  rigType?: string;
  allowedCastArea?: import('./lake.types').IAllowedCastArea;
}

export type FishStateType =
  'Idle' | 'Interested' | 'Biting' | 'Hooked' | 'Escaping';

export interface IFishVisualState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  t: number;
  opacity: number;
}
