import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type {
  GamePhaseType,
  CatchResultType,
  IGameState,
  ILossEvent,
  IGearAction,
  IThrownGroundbait,
  WeatherType,
} from '@/common/types';

import { getLakeById } from '@/common/configs/game';
import { getDefaultFloatDepthCm } from '@/common/utils/float-depth.util';

const INITIAL: IGameState & { pendingEquips: IGearAction[] } = {
  currentLakeId: null,
  phase: 'idle',
  tension: 0,
  isBroken: false,
  depthMeters: 1.0,
  baseDepth: 100,
  thrownGroundbait: null,
  lastCatch: null,
  lossEvent: null,
  weather: 'clear',
  weatherForecast: [],
  lastWeatherUpdateHour: null,
  pendingEquips: [],
};

const gameSlice = createSlice({
  name: 'game',
  initialState: INITIAL,
  reducers: {
    addPendingEquips(state, action: PayloadAction<IGearAction[]>) {
      state.pendingEquips.push(...action.payload);
    },
    clearPendingEquips(state) {
      state.pendingEquips = [];
    },
    /** Puts back changes whose flush failed, ahead of anything queued since. */
    requeuePendingEquips(state, action: PayloadAction<IGearAction[]>) {
      state.pendingEquips.unshift(...action.payload);
    },

    setCurrentLake(state, action: PayloadAction<string | null>) {
      state.currentLakeId = action.payload;
      const lake = action.payload ? getLakeById(action.payload) : null;
      if (lake) state.baseDepth = getDefaultFloatDepthCm(lake);
    },

    setPhase(state, action: PayloadAction<GamePhaseType>) {
      state.phase = action.payload;
    },

    setTension(
      state,
      action: PayloadAction<{ value: number; broken: boolean }>,
    ) {
      state.tension = action.payload.value;
      state.isBroken = action.payload.broken;
    },

    setDepth(state, action: PayloadAction<number>) {
      state.depthMeters = action.payload;
    },
    setBaseDepth(state, action: PayloadAction<number>) {
      state.baseDepth = action.payload;
    },

    setThrownGroundbait(
      state,
      action: PayloadAction<IThrownGroundbait | null>,
    ) {
      state.thrownGroundbait = action.payload;
    },

    setCatch(state, action: PayloadAction<CatchResultType>) {
      state.lastCatch = action.payload;
    },

    setLossEvent(state, action: PayloadAction<ILossEvent>) {
      state.lossEvent = action.payload;
    },
    clearLossEvent(state) {
      state.lossEvent = null;
    },

    setWeatherForecast(state, action: PayloadAction<WeatherType[]>) {
      state.weatherForecast = action.payload;
      if (action.payload.length > 0) {
        state.weather = action.payload[0];
      }
    },
    setLastWeatherUpdateHour(state, action: PayloadAction<number>) {
      state.lastWeatherUpdateHour = action.payload;
    },
    setWeather(state, action: PayloadAction<WeatherType>) {
      state.weather = action.payload;
    },

    resetGame(state) {
      state.phase = 'idle';
      state.tension = 0;
      state.isBroken = false;
      state.lastCatch = null;
      state.lossEvent = null;
    },
  },
});

export const {
  addPendingEquips,
  clearPendingEquips,
  requeuePendingEquips,
  setCurrentLake,
  setPhase,
  setTension,
  setDepth,
  setThrownGroundbait,
  setCatch,
  setLossEvent,
  clearLossEvent,
  setWeather,
  setWeatherForecast,
  setLastWeatherUpdateHour,
  setBaseDepth,
  resetGame,
} = gameSlice.actions;
export default gameSlice.reducer;
