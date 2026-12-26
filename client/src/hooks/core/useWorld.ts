import { useEffect } from 'react';

import { useAppDispatch } from '@/hooks/core/useAppStore';
import { GameService } from '@/services/game.service';
import { setWeatherForecast } from '@/store/slices/gameSlice';

import { GameEvents } from '@/game/engine/GameEvents';
import { TimeManager } from '@/game/managers/TimeManager';

/** Keeps the weather in the store in step with the clock of the world. */
export function useWorld() {
  const dispatch = useAppDispatch();

  useEffect(() => {
    const update = () => {
      dispatch(setWeatherForecast(TimeManager.getForecast()));
    };
    update();
    return GameEvents.on('timeUpdate', update);
  }, [dispatch]);

  useEffect(() => {
    GameService.getWorld()
      .then((world) => TimeManager.setWorld(world))
      .catch((error) =>
        console.warn('[World] The usual time and weather are used:', error),
      );
  }, []);
}
