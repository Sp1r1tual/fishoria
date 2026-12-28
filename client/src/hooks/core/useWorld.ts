import { useEffect } from 'react';

import { useAppDispatch, useAppSelector } from '@/hooks/core/useAppStore';
import { GameService } from '@/services/game.service';
import { setWeatherForecast } from '@/store/slices/gameSlice';

import { GameEvents } from '@/game/engine/GameEvents';
import { TimeManager } from '@/game/managers/TimeManager';

/** Keeps the weather in the store in step with the clock of the world. */
export function useWorld() {
  const dispatch = useAppDispatch();
  const timeShift = useAppSelector((s) => s.settings.timeShift ?? null);
  const ownWeather = useAppSelector((s) => s.settings.ownWeather ?? null);
  const onlineMode = useAppSelector((s) => s.settings.onlineMode);

  useEffect(() => {
    let known = '';
    const update = () => {
      const forecast = TimeManager.getForecast();
      // Told at every step of a hand that winds the time, mostly the same.
      if (known === forecast.join()) return;
      known = forecast.join();
      dispatch(setWeatherForecast(forecast));
    };
    update();
    return GameEvents.on('timeUpdate', update);
  }, [dispatch]);

  // The mode as well: a moderator moves the time without the settings.
  useEffect(
    () => TimeManager.setOwnShift(onlineMode ? null : timeShift),
    [onlineMode, timeShift],
  );
  useEffect(
    () => TimeManager.setWeather(onlineMode ? null : ownWeather),
    [onlineMode, ownWeather],
  );

  useEffect(() => {
    GameService.getWorld()
      .then((world) => TimeManager.setWorld(world))
      .catch((error) =>
        console.warn('[World] The usual time and weather are used:', error),
      );
  }, []);
}
