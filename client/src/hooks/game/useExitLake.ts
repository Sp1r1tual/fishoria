import { useCallback, type RefObject } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import type { IPlayerProfile } from '@/common/types';

import { useAppDispatch } from '@/hooks/core/useAppStore';
import { store } from '@/store/store';
import {
  resetGame,
  setCurrentLake,
  setGroundbaitExpiry,
} from '@/store/slices/gameSlice';
import { navigateTo } from '@/store/slices/uiSlice';
import { PLAYER_KEYS } from '@/queries/player.queries';
import {
  flushPendingEquips,
  useEquipMutation,
} from '@/queries/inventory.queries';

import type { LakeScene } from '@/game/engine/scenes/LakeScene';
import { TimeManager } from '@/game/managers/TimeManager';

/** Leaves the lake for the main menu (exit button and Esc). */
export function useExitLake(sceneRef: RefObject<LakeScene | null>) {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const { mutate: equip } = useEquipMutation();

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

    sceneRef.current?.resetCast();
    dispatch(setGroundbaitExpiry(null));
    sceneRef.current?.setActiveGroundbait('none', null);

    // Out of the lake first, so the groundbait change below goes straight
    // to the server instead of the queue.
    dispatch(setCurrentLake(null));

    const player = queryClient.getQueryData<IPlayerProfile>(
      PLAYER_KEYS.profile(),
    );
    if (player?.activeGroundbait && player.activeGroundbait !== 'none') {
      equip({ targetType: 'groundbait', targetId: 'none' });
    }

    dispatch(resetGame());
    dispatch(navigateTo('mainMenu'));
  }, [dispatch, queryClient, equip, sceneRef]);
}
