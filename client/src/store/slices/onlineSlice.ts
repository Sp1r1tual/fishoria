import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type {
  IChatMessage,
  IChatRoomState,
  ConnectionStatusType,
  IChatHistoryResponse,
} from '@/common/types';

const MAX_MESSAGES = 100;

interface OnlineState {
  connectionStatus: ConnectionStatusType;
  chatConnectionStatus: ConnectionStatusType;
  messages: IChatMessage[];
  roomState: IChatRoomState | null;
  lakesOnlineStats: Record<string, number>;
  currentChatLakeId: string | null;
  readPointers: Record<string, string>;
  isSessionOffline: boolean;
}

const initialState: OnlineState = {
  connectionStatus: 'offline',
  chatConnectionStatus: 'offline',
  messages: [],
  roomState: null,
  lakesOnlineStats: {},
  currentChatLakeId: null,
  readPointers: {},
  isSessionOffline: false,
};

const onlineSlice = createSlice({
  name: 'online',
  initialState,
  reducers: {
    setConnectionStatus(state, action: PayloadAction<ConnectionStatusType>) {
      state.connectionStatus = action.payload;
    },

    setChatConnectionStatus(
      state,
      action: PayloadAction<ConnectionStatusType>,
    ) {
      state.chatConnectionStatus = action.payload;
    },

    addChatMessage(state, action: PayloadAction<IChatMessage>) {
      if (state.messages.some(({ id }) => id === action.payload.id)) return;
      state.messages = [
        ...state.messages.slice(-(MAX_MESSAGES - 1)),
        action.payload,
      ];
    },

    deleteChatMessage(state, action: PayloadAction<string>) {
      state.messages = state.messages.filter((m) => m.id !== action.payload);
    },

    setChatHistory(state, action: PayloadAction<IChatHistoryResponse>) {
      const { messages, events } = action.payload;
      // A message may come before the history and not be in it yet; and the
      // history of the last lake may come after the player has left it.
      const byId = new Map(
        [...state.messages, ...messages, ...events]
          .filter(({ lakeId }) => !lakeId || lakeId === state.currentChatLakeId)
          .map((message) => [message.id, message]),
      );
      state.messages = [...byId.values()]
        .sort(
          (a, b) =>
            new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
        )
        .slice(-MAX_MESSAGES);
      state.readPointers = action.payload.readPointers;
    },

    setReadPointer(
      state,
      action: PayloadAction<{ type: string; messageId: string }>,
    ) {
      state.readPointers[action.payload.type] = action.payload.messageId;
    },

    setRoomState(state, action: PayloadAction<IChatRoomState>) {
      state.roomState = action.payload;
    },

    setLakesOnlineStats(state, action: PayloadAction<Record<string, number>>) {
      state.lakesOnlineStats = action.payload;
    },

    setCurrentChatLakeId(state, action: PayloadAction<string | null>) {
      state.currentChatLakeId = action.payload;
    },

    clearChat(state) {
      state.messages = [];
      state.roomState = null;
      state.currentChatLakeId = null;
      state.readPointers = {};
    },

    setSessionOffline(state, action: PayloadAction<boolean>) {
      state.isSessionOffline = action.payload;
      if (action.payload) {
        state.connectionStatus = 'offline';
        state.chatConnectionStatus = 'offline';
      }
    },
    resetOnline() {
      return initialState;
    },
  },
});

export const selectGlobalConnectionStatus = (state: {
  online: OnlineState;
}) => {
  const { connectionStatus, chatConnectionStatus, isSessionOffline } =
    state.online;

  if (isSessionOffline) return 'offline';

  if (connectionStatus === 'error' || chatConnectionStatus === 'error') {
    return 'error';
  }
  if (
    connectionStatus === 'connecting' ||
    chatConnectionStatus === 'connecting'
  ) {
    return 'connecting';
  }

  if (connectionStatus === 'online' && chatConnectionStatus === 'online') {
    return 'online';
  }
  return 'offline';
};

export const {
  setConnectionStatus,
  setChatConnectionStatus,
  addChatMessage,
  deleteChatMessage,
  setChatHistory,
  setReadPointer,
  setRoomState,
  setLakesOnlineStats,
  setCurrentChatLakeId,
  clearChat,
  setSessionOffline,
  resetOnline,
} = onlineSlice.actions;

export default onlineSlice.reducer;
