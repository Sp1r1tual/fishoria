import { useCallback, type RefObject } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { useAppDispatch } from '@/hooks/core/useAppStore';
import { store } from '@/store/store';
import { resetGame, setCurrentLake } from '@/store/slices/gameSlice';
import { navigateTo } from '@/store/slices/uiSlice';
import { PLAYER_KEYS } from '@/queries/player.queries';
import { flushPendingEquips } from '@/queries/inventory.queries';

import type { LakeScene } from '@/game/engine/scenes/LakeScene';
import { TimeManager } from '@/game/managers/TimeManager';

/** Leaves the lake for the main menu (exit button and Esc). */
export function useExitLake(sceneRef: RefObject<LakeScene | null>) {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();

  return useCallback(() => {
    const { game } = store.getState();
    TimeManager.saveSessionData(
      game.weather,
      game.weatherForecast,
      game.lastWeatherUpdateHour,
    );

    // Otherwise stale gear changes stay queued and overwrite whatever is
    // picked in the menu on the next catch. If the flush fails, show what
    // the server really has.
    flushPendingEquips({ keepOnFailure: false }).catch((error) => {
      console.error('Failed to flush gears on exit', error);
      queryClient.invalidateQueries({ queryKey: PLAYER_KEYS.profile() });
    });

    // A thrown groundbait stays in this lake: coming back before it wears
    // off (after a trip to the shop, say) finds it still working.
    sceneRef.current?.resetCast();
    dispatch(setCurrentLake(null));
    dispatch(resetGame());
    dispatch(navigateTo('mainMenu'));
  }, [dispatch, queryClient, sceneRef]);
}
