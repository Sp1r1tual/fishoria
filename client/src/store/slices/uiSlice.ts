import { createSlice, type PayloadAction, nanoid } from '@reduxjs/toolkit';

import type { ScreenType, IToast, IPublicPlayerProfile } from '@/common/types';

interface IUiState {
  screen: ScreenType;
  previousScreen: ScreenType;
  toasts: IToast[];
  gameAssetsLoaded: boolean;
  profileModal: {
    isOpen: boolean;
    player: IPublicPlayerProfile | null;
    isError: boolean;
  };
  isWeatherModalOpen: boolean;
  isNetworkOffline: boolean;
}

const INITIAL_STATE: IUiState = {
  screen: 'mainMenu',
  previousScreen: 'mainMenu',
  toasts: [],
  gameAssetsLoaded: false,
  profileModal: {
    isOpen: false,
    player: null,
    isError: false,
  },
  isWeatherModalOpen: false,
  isNetworkOffline:
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
};

const uiSlice = createSlice({
  name: 'ui',
  initialState: INITIAL_STATE,
  reducers: {
    navigateTo(state, action: PayloadAction<ScreenType>) {
      state.previousScreen = state.screen;
      state.screen = action.payload;
    },

    addToast: {
      reducer(state, action: PayloadAction<IToast>) {
        const { type, message } = action.payload;
        if (
          type === 'error' &&
          state.toasts.some((t) => t.type === type && t.message === message)
        ) {
          return;
        }
        state.toasts.push(action.payload);
      },
      prepare(toast: Omit<IToast, 'id'>) {
        return {
          payload: {
            ...toast,
            id: nanoid(),
          },
        };
      },
    },
    removeToast(state, action: PayloadAction<string>) {
      state.toasts = state.toasts.filter((t) => t.id !== action.payload);
    },

    setGameAssetsLoaded(state, action: PayloadAction<boolean>) {
      state.gameAssetsLoaded = action.payload;
    },
    openProfileModal(
      state,
      action: PayloadAction<{
        player: IPublicPlayerProfile | null;
        isError?: boolean;
      }>,
    ) {
      state.profileModal = {
        isOpen: true,
        player: action.payload.player,
        isError: action.payload.isError ?? false,
      };
    },
    closeProfileModal(state) {
      state.profileModal.isOpen = false;
    },
    openWeatherModal(state) {
      state.isWeatherModalOpen = true;
    },
    closeWeatherModal(state) {
      state.isWeatherModalOpen = false;
    },
    setNetworkOffline(state, action: PayloadAction<boolean>) {
      state.isNetworkOffline = action.payload;
    },
  },
});

export const {
  navigateTo,
  addToast,
  removeToast,
  setGameAssetsLoaded,
  openProfileModal,
  closeProfileModal,
  openWeatherModal,
  closeWeatherModal,
  setNetworkOffline,
} = uiSlice.actions;

/** Also while the keepnet or the gear is open over the lake. */
export const selectIsAtLake = ({ ui }: { ui: IUiState }) =>
  ui.screen === 'game' || ui.screen === 'inventory' || ui.screen === 'gear';

export default uiSlice.reducer;
