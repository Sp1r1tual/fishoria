import { useEffect, useRef } from 'react';

import type { WeatherType } from '@/common/types';

import { useAppSelector, useAppDispatch } from '@/hooks/core/useAppStore';
import {
  setWeather,
  setWeatherForecast,
  setLastWeatherUpdateHour,
} from '@/store/slices/gameSlice';
import type { AppDispatch } from '@/store/store';

import { TimeManager } from '@/game/managers/TimeManager';
import { getNextForecast } from '@/common/utils/weather-forecast.util';

const SAVE_EVERY_HOURS = 0.5;

const updateForecast = (
  dispatch: AppDispatch,
  forecast: WeatherType[] | undefined,
  lastHour: number | null,
) => {
  const currentHour = TimeManager.getTime('game').getUTCHours();
  const next = getNextForecast(forecast, lastHour, currentHour);
  if (!next) return;
  dispatch(setWeatherForecast(next));
  dispatch(setLastWeatherUpdateHour(currentHour));
};

export function SessionSync() {
  const dispatch = useAppDispatch();
  const weather = useAppSelector((s) => s.game.weather);
  const weatherForecast = useAppSelector((s) => s.game.weatherForecast);
  const lastWeatherUpdateHour = useAppSelector(
    (s) => s.game.lastWeatherUpdateHour,
  );
  const onlineMode = useAppSelector((s) => s.settings.onlineMode);

  const lastAutoSaveRef = useRef<number>(0);
  const stateRef = useRef({
    weatherForecast,
    lastWeatherUpdateHour,
    onlineMode,
  });

  useEffect(() => {
    stateRef.current = { weatherForecast, lastWeatherUpdateHour, onlineMode };
  }, [weatherForecast, lastWeatherUpdateHour, onlineMode]);

  useEffect(() => {
    const session = TimeManager.loadSessionData();
    const savedForecast = session?.weatherForecast as WeatherType[] | undefined;
    const savedHour = session?.lastWeatherUpdateHour;

    if (session?.weather) dispatch(setWeather(session.weather as WeatherType));
    if (savedForecast) dispatch(setWeatherForecast(savedForecast));
    if (savedHour != null) dispatch(setLastWeatherUpdateHour(savedHour));

    updateForecast(
      dispatch,
      savedForecast ?? stateRef.current.weatherForecast,
      savedHour ?? stateRef.current.lastWeatherUpdateHour,
    );
  }, [dispatch]);

  useEffect(() => {
    lastAutoSaveRef.current = TimeManager.getGameTimeHours();

    const interval = setInterval(() => {
      const now = TimeManager.getGameTimeHours();
      if (Math.abs(now - lastAutoSaveRef.current) >= SAVE_EVERY_HOURS) {
        TimeManager.saveSessionData(
          weather,
          weatherForecast,
          lastWeatherUpdateHour,
        );
        lastAutoSaveRef.current = now;
      }

      const known = stateRef.current;
      if (known.onlineMode) return;
      updateForecast(
        dispatch,
        known.weatherForecast,
        known.lastWeatherUpdateHour,
      );
    }, 1000);

    return () => clearInterval(interval);
  }, [weather, weatherForecast, lastWeatherUpdateHour, dispatch]);

  return null;
}
