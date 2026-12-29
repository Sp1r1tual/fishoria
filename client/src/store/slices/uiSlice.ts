import { createSlice, type PayloadAction, nanoid } from '@reduxjs/toolkit';

import type {
  ConversationType,
  ScreenType,
  IToast,
  IPublicPlayerProfile,
} from '@/common/types';

interface IUiState {
  screen: ScreenType;
  toasts: IToast[];
  gameAssetsLoaded: boolean;
  profileModal: {
    isOpen: boolean;
    player: IPublicPlayerProfile | null;
    isError: boolean;
  };
  /** The friend whose messages are open. */
  conversation: ConversationType | null;
  isWeatherModalOpen: boolean;
  isNetworkOffline: boolean;
}

const INITIAL_STATE: IUiState = {
  screen: 'mainMenu',
  toasts: [],
  gameAssetsLoaded: false,
  profileModal: {
    isOpen: false,
    player: null,
    isError: false,
  },
  conversation: null,
  isWeatherModalOpen: false,
  isNetworkOffline:
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
};

const uiSlice = createSlice({
  name: 'ui',
  initialState: INITIAL_STATE,
  reducers: {
    navigateTo(state, action: PayloadAction<ScreenType>) {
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
    openConversation(state, action: PayloadAction<ConversationType>) {
      const { id, username } = action.payload;
      state.conversation = { id, username };
    },
    closeConversation(state) {
      state.conversation = null;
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
  openConversation,
  closeConversation,
  openWeatherModal,
  closeWeatherModal,
  setNetworkOffline,
} = uiSlice.actions;

/** Also while the keepnet or the gear is open over the lake. */
export const selectIsAtLake = ({ ui }: { ui: IUiState }) =>
  ui.screen === 'game' || ui.screen === 'inventory' || ui.screen === 'gear';

export default uiSlice.reducer;
