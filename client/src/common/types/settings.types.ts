import type { WeatherType } from './index';

export interface ISettingsState {
  musicEnabled: boolean;
  sfxEnabled: boolean;
  ambientEnabled?: boolean;
  musicVolume: number;
  sfxVolume: number;
  ambientVolume?: number;
  language?: 'en' | 'uk';
  onlineMode?: boolean;
  /** How far the time of a player who is not online is moved, in game ms. */
  timeShift?: number | null;
  /** The weather such a player has chosen; null is the one of the forecast. */
  ownWeather?: WeatherType | null;
  biteNotifications?: boolean;
}
