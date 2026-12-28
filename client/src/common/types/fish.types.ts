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

export type FightStyleType =
  'dasher' | 'runner' | 'puller' | 'dodger' | 'sleeper' | 'fading';

export interface IFightStyle {
  moves: Record<'run' | 'sweep' | 'charge', number>;
  moveSec: number;
  pause: number;
  /** The chance that one move follows another without a pause. */
  combo: number;
  speed: number;
  vigour: number;
  cost: number;
}

export interface IFightCharacter extends IFightStyle {
  /** The fight has two parts: by the shore, or when little stamina is left. */
  change?: { when: 'atShore' | 'tired'; at: number; style: IFightStyle };
}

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
  weightRange: { min: number; max: number };
  activityByTimeOfDay: IActivityByTimeOfDay;
  activityByWeather: Record<WeatherType, number>;
  preferredBaits: BaitTypeType[];
  preferredGroundbait: GroundbaitTypeType;

  behavior: IFishBehaviorTraits;
  fightStyle: FightStyleType;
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
