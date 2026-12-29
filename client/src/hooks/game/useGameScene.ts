import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';

import type { BaitTypeType, IPlayerProfile } from '@/common/types';

import { useGameAudio } from '@/hooks/audio/useGameAudio';
import { useIsPortrait } from '@/hooks/ui/useIsPortrait';

import { useAppDispatch, useAppSelector } from '@/hooks/core/useAppStore';
import { store } from '@/store/store';
import { addToast } from '@/store/slices/uiSlice';
import { usePlayerQuery } from '@/queries/player.queries';
import { useBreakGearMutation } from '@/queries/game.queries';
import { useExitLake } from '@/hooks/game/useExitLake';

import { Game } from '@/game/engine/Game';
import { LakeScene } from '@/game/engine/scenes/LakeScene';

import { getLakeById } from '@/common/configs/game';
import { getSafeAreaInsets } from '@/common/utils/device.util';
import {
  resolveActiveBait,
  resolveEquippedGear,
} from '@/common/utils/gear.util';

import { createSceneCallbacks } from './scene-callbacks';

function applyPlayerToScene(scene: LakeScene, player: IPlayerProfile): void {
  const gear = resolveEquippedGear(player);
  scene.setGear(gear.rod, gear.reel, gear.line, gear.hook);
  scene.setAvailableLineLength(gear.lineMeters);

  const bait = resolveActiveBait(player);
  scene.setActiveBait(bait.id as BaitTypeType, bait.isAvailable);
}

interface UseGameSceneOptions {
  currentLakeId: string | null;
}

export function useGameScene({ currentLakeId }: UseGameSceneOptions) {
  const dispatch = useAppDispatch();
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<LakeScene | null>(null);
  const gameRef = useRef<Game | null>(null);
  // A ref, not an effect dependency: a language change must not rebuild
  // the whole game in the middle of a cast.
  const { t } = useTranslation();
  const tRef = useRef(t);

  const { data: player, isLoading: isPlayerLoading } = usePlayerQuery();
  const breakMutation = useBreakGearMutation();

  const audio = useGameAudio();
  const audioRef = useRef(audio);
  useEffect(() => {
    audioRef.current = audio;
  }, [audio]);

  const [isLoading, setIsLoading] = useState(true);
  const [debugActive, setDebugActive] = useState(false);
  const [isSnagActive, setIsSnagActive] = useState(false);
  const [isEchoSounderActive, setIsEchoSounderActive] = useState(false);

  const exitLake = useExitLake(sceneRef);

  // PortraitOverlay hides the lake then.
  const isCovered = useIsPortrait();
  const isCoveredRef = useRef(isCovered);
  // Before the browser paints: the lake is seen as soon as the cover is gone.
  useLayoutEffect(() => {
    isCoveredRef.current = isCovered;
    gameRef.current?.setCovered(isCovered);
  }, [isCovered]);

  const weather = useAppSelector((s) => s.game.weather);

  useEffect(() => {
    sceneRef.current?.setWeather(weather);
  }, [weather]);

  const breakMutationRef = useRef(breakMutation);
  const exitLakeRef = useRef(exitLake);
  const playerRef = useRef(player);

  useEffect(() => {
    breakMutationRef.current = breakMutation;
    exitLakeRef.current = exitLake;
    playerRef.current = player;
    tRef.current = t;
  }, [breakMutation, exitLake, player, t]);

  const handleResize = useCallback(() => {
    if (!containerRef.current || !gameRef.current) return;
    const w = containerRef.current.clientWidth;
    const h = containerRef.current.clientHeight;
    if (w > 0 && h > 0) {
      gameRef.current.resize(w, h);
    }
    sceneRef.current?.setSafeAreaLeft(getSafeAreaInsets().left);
  }, []);

  useEffect(() => {
    if (!containerRef.current || !currentLakeId || isPlayerLoading) return;

    let isMounted = true;

    async function start() {
      if (!containerRef.current || !currentLakeId || !playerRef.current) return;

      setIsLoading(true);
      const lakeConfig = getLakeById(currentLakeId);
      if (!lakeConfig) return;

      const game = new Game();
      gameRef.current = game;
      game.setCovered(isCoveredRef.current);
      await game.init(containerRef.current);

      if (!isMounted) {
        game.destroy();
        return;
      }

      const scene = new LakeScene(
        lakeConfig,
        createSceneCallbacks({
          lakeId: currentLakeId,
          getPlayer: () => playerRef.current,
          getAudio: () => audioRef.current,
          getT: () => tRef.current,
          breakGear: (loss) => breakMutationRef.current.mutate(loss),
          onDebugToggle: setDebugActive,
          onEchoSounderToggle: setIsEchoSounderActive,
          onSnagToggle: setIsSnagActive,
        }),
        'game',
      );

      // Before the first frame: a later change of the weather is a slow one.
      scene.setWeather(store.getState().game.weather);
      await game.loadScene(scene);

      // Left the lake while the scene was loading: the cleanup already
      // destroyed the game, and Game.loadScene disposed of the scene.
      if (!isMounted) return;

      sceneRef.current = scene;
      scene.setSafeAreaLeft(getSafeAreaInsets().left);

      const { weather, baseDepth, thrownGroundbait } = store.getState().game;
      if (playerRef.current) applyPlayerToScene(scene, playerRef.current);
      scene.setWeather(weather);
      scene.setBaseDepth(baseDepth);
      scene.setThrownGroundbait(thrownGroundbait);

      // The first frames are slow: they are left behind the loading screen.
      await game.settle();
      if (isMounted) setIsLoading(false);
    }

    start().catch((error) => {
      if (!isMounted) return;
      console.error('Failed to load the lake', error);
      dispatch(
        addToast({ type: 'error', message: tRef.current('game.loadFailed') }),
      );
      exitLakeRef.current();
    });

    let resizeTimer: ReturnType<typeof setTimeout>;
    const debouncedResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(handleResize, 100);
    };
    const orientationHandler = () => {
      handleResize();
      setTimeout(handleResize, 100);
      setTimeout(handleResize, 300);
    };

    window.addEventListener('resize', debouncedResize);
    window.addEventListener('orientationchange', orientationHandler);

    return () => {
      isMounted = false;
      clearTimeout(resizeTimer);
      window.removeEventListener('resize', debouncedResize);
      window.removeEventListener('orientationchange', orientationHandler);
      gameRef.current?.destroy();
      gameRef.current = null;
      sceneRef.current = null;
    };
  }, [currentLakeId, dispatch, handleResize, isPlayerLoading]);

  const baseDepth = useAppSelector((s) => s.game.baseDepth);

  useEffect(() => {
    if (!player || !sceneRef.current) return;
    applyPlayerToScene(sceneRef.current, player);
    sceneRef.current.setBaseDepth(baseDepth);
  }, [player, baseDepth]);

  const thrownGroundbait = useAppSelector((s) => s.game.thrownGroundbait);

  useEffect(() => {
    sceneRef.current?.setThrownGroundbait(thrownGroundbait);
  }, [thrownGroundbait]);

  return {
    containerRef,
    sceneRef,
    isLoading,
    debugActive,
    isSnagActive,
    isEchoSounderActive,
  };
}
