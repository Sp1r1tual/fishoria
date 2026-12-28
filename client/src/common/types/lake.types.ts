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
  /** `false` when the picture has none, and `stars` are all there is. */
  areStarsPainted?: boolean;
}

/** How each of them looks is in `ShoreLights.ts`. */
export type ShoreLightType =
  'lighthouse' | 'roof' | 'campfire' | 'village' | 'car' | 'ship';

export interface IShoreLight {
  kind: ShoreLightType;
  x: number;
  y: number;
  /** A car or a ship goes there across, and then back. */
  to?: number;
}

/** How each of them looks is in `VapourEffect.ts`. A campfire smokes itself. */
export type VapourType = 'chimney' | 'campfire' | 'slope';

export interface IVapour {
  kind: VapourType;
  x: number;
  y: number;
}

/** All of it in shares of the picture. */
export interface IShoreConfig {
  lights?: readonly IShoreLight[];
  /** The place and the brightness of each, one after another. */
  windows?: readonly number[];
  vapours?: readonly IVapour[];
}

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
  /** Salt water: it foams and glows at night, and no dragonflies live by it. */
  isSea?: boolean;
  shore?: IShoreConfig;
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
  /** What is heard there, the urls. */
  sounds: { day: string; night: string };
  trashChance: number;
  unlockLevel: number;
}
