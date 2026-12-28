import type { WeatherType } from './game.types';

export interface IWorldChange {
  shiftHours: number;
  /** Instead of the usual weather around this hour. */
  weather: { hourIndex: number; weather: WeatherType } | null;
}

export interface IWorld extends IWorldChange {
  /** The time of the server, ms. */
  now: number;
}
