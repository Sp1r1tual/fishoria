import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type { ISettingsState } from '@/common/types';

const SETTINGS_SAVE_KEY = 'fishoria_settings';

const getInitialLanguage = (): 'en' | 'uk' => {
  const saved = localStorage.getItem('i18nextLng');
  if (saved === 'en' || saved === 'uk') return saved;

  const browser = navigator.language?.split('-')[0];
  return browser === 'uk' ? 'uk' : 'en';
};

const loadSettings = (): ISettingsState => {
  const defaults: ISettingsState = {
    musicEnabled: true,
    sfxEnabled: true,
    ambientEnabled: true,
    musicVolume: 50,
    sfxVolume: 80,
    ambientVolume: 60,
    language: getInitialLanguage(),
    onlineMode: true,
    timeShift: null,
    ownWeather: null,
    biteNotifications: false,
  };

  try {
    const raw = localStorage.getItem(SETTINGS_SAVE_KEY);
    if (raw) {
      const stored = JSON.parse(raw);
      return { ...defaults, ...stored };
    }
  } catch (err) {
    console.error('Failed to load settings:', err);
  }
  return defaults;
};

const settingsSlice = createSlice({
  name: 'settings',
  initialState: loadSettings(),
  reducers: {
    updateSettings(state, action: PayloadAction<Partial<ISettingsState>>) {
      Object.assign(state, action.payload);
      // Everybody online has the same time and weather.
      if (state.onlineMode) {
        state.timeShift = null;
        state.ownWeather = null;
      }
      try {
        localStorage.setItem(SETTINGS_SAVE_KEY, JSON.stringify(state));
      } catch (err) {
        console.error('Failed to save settings:', err);
      }
    },
  },
});

export const { updateSettings } = settingsSlice.actions;

export default settingsSlice.reducer;
