import type { IVec2 } from './engine.types';

export type TimeOfDayType = 'morning' | 'day' | 'evening' | 'night';

export interface IDepthMapConfig {
  type: 'grid' | 'function';
  data?: number[][];
  fn?: (xNorm: number, yNorm: number) => number;
  minDepth: number;
  maxDepth: number;
}

export interface ISpeciesSpawnRate {
  speciesId: string;
  preferredDepthRange: { min: number; max: number };
  baseCatchChance?: number;
  /** The biggest one of this lake, kg, when it is less than of the species. */
  maxWeight?: number;
}

export interface IFishSpawnsConfig {
  species?: ISpeciesSpawnRate[];
}

export interface IAllowedCastArea {
  type: 'polygon' | 'circle';
  points?: IVec2[];
  center?: IVec2;
  radius?: number;
}

export interface IObstacle {
  id: string;
  type: 'circle' | 'polygon';
  position: IVec2;
  radius?: number;
  points?: IVec2[];
}

export interface ITimeOfDayLakeConfig {
  waterColor: number;
  bgImageUrl: string;
  thumbnailUrl: string;
}

export type BirdType = 'gull' | 'duck' | 'pigeon' | 'swallow';

/** All of it in shares of the picture. */
export interface ISkyConfig {
  /** Over what place of the shore the sun goes down. */
  sunX: number;
  /** The highest things on the shore, at even steps from left to right. */
  skyline: readonly number[];
  /** The place and the brightness of each, one after another. */
  stars: readonly number[];
}

/** What the wind carries over the water by day. */
export type DriftType = 'leaves' | 'fluff';

export interface IEnvironmentConfig {
  waterBoundaryY: number;
  /** How high and long the waves are: 6 is a calm lake, 8 is a sea. */
  waterRippleScale?: number;
  /** How fast the waves run: 1 is a fresh wind, 0.5 is twice as slow. */
  waveSpeed: number;
  sky: ISkyConfig;
  /** How many of them there are at night, 0–1. */
  fireflies?: number;
  drift?: DriftType;
  /** At night this sea shines where it is touched. */
  hasSeaGlow?: boolean;
  birds?: readonly BirdType[];
}

export interface ILakeConfig {
  id: string;
  name: string;
  description: string;
  backgroundColor: number;
  depthMap: IDepthMapConfig;
  fishSpawns: IFishSpawnsConfig;
  allowedCastArea: IAllowedCastArea;
  obstacles: IObstacle[];
  timeOfDayConfig: Record<TimeOfDayType, ITimeOfDayLakeConfig>;
  environment: IEnvironmentConfig;
  trashChance: number;
  unlockLevel: number;
}
