export interface ISettingsState {
  musicEnabled: boolean;
  sfxEnabled: boolean;
  ambientEnabled?: boolean;
  musicVolume: number;
  sfxVolume: number;
  ambientVolume?: number;
  language?: 'en' | 'uk';
  onlineMode?: boolean;
  biteNotifications?: boolean;
}
