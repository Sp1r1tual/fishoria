import { useEffect, useRef, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import type {
  IOverload,
  IPlayerProfile,
  CatchResultType,
  BaitTypeType,
} from '@/common/types';

import { useGameAudio } from '@/hooks/audio/useGameAudio';
import { useIsPortrait } from '@/hooks/ui/useIsPortrait';

import { useAppDispatch, useAppSelector } from '@/hooks/core/useAppStore';
import { store } from '@/store/store';
import {
  setPhase,
  setTension,
  setDepth,
  setCatch,
  setThrownGroundbait,
  setLossEvent,
} from '@/store/slices/gameSlice';
import { selectIsModerator } from '@/store/slices/authSlice';
import { addToast } from '@/store/slices/uiSlice';
import { usePlayerQuery } from '@/queries/player.queries';
import {
  useCatchFishMutation,
  useBreakGearMutation,
} from '@/queries/game.queries';
import { useExitLake } from '@/hooks/game/useExitLake';

import { Game } from '@/game/engine/Game';
import { LakeScene } from '@/game/engine/scenes/LakeScene';
import { getEscapeLoss } from '@/game/domain/mechanics/escape-loss';
import { GameEvents } from '@/game/engine/GameEvents';

import { getLakeById, GAME_CHANCES } from '@/common/configs/game';
import { getSafeAreaInsets } from '@/common/utils/device.util';
import { hasCaughtFish } from '@/common/utils/lake-stats.util';
import { formatWeight } from '@/common/utils/fish.utils';
import { showBiteNotification } from '@/common/notifications/bite-notification';
import {
  getWeakestPart,
  resolveActiveBait,
  resolveEquippedGear,
} from '@/common/utils/gear.util';

const LOSS_BY_ESCAPE = {
  slack: 'escape',
  strain: 'strain',
  heavy: 'heavy',
  late: 'late',
  weak: 'weak',
} as const;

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
  const isReelingRef = useRef(false);
  // A ref, not an effect dependency: a language change must not rebuild
  // the whole game in the middle of a cast.
  const { t } = useTranslation();
  const tRef = useRef(t);

  const { data: player, isLoading: isPlayerLoading } = usePlayerQuery();
  const catchMutation = useCatchFishMutation();
  const breakMutation = useBreakGearMutation();

  const rodDamageRef = useRef(0);
  const reelDamageRef = useRef(0);
  const hookedWeightRef = useRef(0);
  const shownWarningsRef = useRef<Set<string>>(new Set());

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
  useEffect(() => {
    isCoveredRef.current = isCovered;
    gameRef.current?.setCovered(isCovered);
  }, [isCovered]);

  const weather = useAppSelector((s) => s.game.weather);

  useEffect(() => {
    if (sceneRef.current) {
      sceneRef.current.setWeather(weather);
    }
  }, [weather]);

  const catchMutationRef = useRef(catchMutation);
  const breakMutationRef = useRef(breakMutation);
  const exitLakeRef = useRef(exitLake);
  const playerRef = useRef(player);

  useEffect(() => {
    catchMutationRef.current = catchMutation;
    breakMutationRef.current = breakMutation;
    exitLakeRef.current = exitLake;
    playerRef.current = player;
    tRef.current = t;
  }, [catchMutation, breakMutation, exitLake, player, t]);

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

    const describeTackle = () => {
      const p = playerRef.current;
      const activeBait = p?.activeBait || 'worm';
      const isLure = activeBait.startsWith('lure_');
      const hookItemId = p ? resolveEquippedGear(p).hookItemId : null;

      const hookName = hookItemId
        ? tRef.current(`gear_items.${hookItemId}.name`)
        : tRef.current('gear.hook');
      const baitName = isLure
        ? hookName
        : tRef.current(`baits.${activeBait}.name`);

      return { activeBait, isLure, hookName, baitName };
    };

    const describeOverload = (): IOverload | undefined => {
      const part = playerRef.current && getWeakestPart(playerRef.current);
      if (!part) return undefined;
      return {
        weight: formatWeight(hookedWeightRef.current),
        limit: part.maxWeight,
        item: tRef.current(`gear_items.${part.itemId}.name`),
      };
    };

    // Rudko explains everything until the first fish: the usual messages about
    // the same would only be in the way.
    const isTaught = () =>
      !!playerRef.current && !hasCaughtFish(playerRef.current);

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

      let lastTension = -1;
      let lastDepth = -1;
      let lastStrain = 0;
      let lastPulse = 0;

      const scene = new LakeScene(
        lakeConfig,
        {
          onTensionChange: (
            value,
            broken,
            isOverloaded,
            escapeProgress,
            isFishPulling,
            strain = 0,
          ) => {
            audioRef.current.onTensionChange(
              value,
              broken,
              isOverloaded,
              escapeProgress,
              isFishPulling,
            );
            GameEvents.emit('tension', {
              value,
              isOverloaded,
              escapeProgress,
              isFishPulling,
              strain,
            });
            // Hard while the player overpulls, light while the fish pulls.
            const isOverpulled = strain > lastStrain;
            lastStrain = strain;
            const pulse = isOverpulled ? 35 : isFishPulling ? 10 : 0;
            const pulsePauseMs = isOverpulled ? 150 : 320 - value * 180;
            if (pulse > 0 && Date.now() - lastPulse > pulsePauseMs) {
              lastPulse = Date.now();
              navigator.vibrate?.(pulse);
            }
            if (isOverloaded && !shownWarningsRef.current.has('overload')) {
              shownWarningsRef.current.add('overload');
              dispatch(
                addToast({
                  type: 'warning',
                  message: tRef.current('game.overload_warning', {
                    ...describeOverload(),
                  }),
                }),
              );
            }
            if (Math.abs(lastTension - value) > 0.05 || broken) {
              lastTension = value;
              dispatch(setTension({ value, broken }));
            }
          },
          onDepthChange: (depthM) => {
            GameEvents.emit('depth', depthM);
            if (Math.abs(lastDepth - depthM) > 0.05) {
              lastDepth = depthM;
              dispatch(setDepth(depthM));
            }
          },
          onLureDepthChange: (depth, groundDepth) => {
            GameEvents.emit('lureDepth', { depth, groundDepth });
          },
          onBite: () => {
            audioRef.current.onBite();
            if (store.getState().settings.biteNotifications) {
              showBiteNotification(
                tRef.current('notifications.bite.title'),
                tRef.current('notifications.bite.body'),
              );
            }
            if (typeof navigator !== 'undefined' && navigator.vibrate) {
              navigator.vibrate([200, 100, 200]);
            }
          },
          onCatch: (result) => {
            audioRef.current.onCatch();

            const res = result as CatchResultType & {
              rodDamage?: number;
              reelDamage?: number;
              tackleStrengthExceeded?: boolean;
            };
            res.rodDamage = rodDamageRef.current;
            res.reelDamage = reelDamageRef.current;

            const p = playerRef.current;
            if (p && res.type === 'fish') {
              res.tackleStrengthExceeded =
                res.weight > resolveEquippedGear(p).maxWeight;
            }

            dispatch(setCatch(result));
          },
          onLineBroke: (meters, type = 'line') => {
            const lostMeters = type === 'line' ? Math.round(meters) : undefined;
            audioRef.current.onLineBroke();
            const { activeBait, isLure, hookName, baitName } = describeTackle();

            dispatch(
              setLossEvent({
                reason: 'tension',
                itemNames: isLure ? [hookName] : [baitName, hookName],
                lostMeters,
                overload: describeOverload(),
              }),
            );

            breakMutationRef.current.mutate({
              type,
              baitId: activeBait,
              lostMeters,
              rodDamage: rodDamageRef.current,
              reelDamage: reelDamageRef.current,
            });
          },
          onGearBroke: (type?: 'rod' | 'reel') => {
            audioRef.current.onLineBroke();

            const p = playerRef.current;
            const gear = p ? resolveEquippedGear(p) : null;

            const rodCondition = gear?.rod?.condition ?? Infinity;
            const reelCondition = gear?.reel?.condition ?? Infinity;

            const targetType: 'rod' | 'reel' =
              type ?? (rodCondition <= reelCondition ? 'rod' : 'reel');

            const brokenItem = gear?.[targetType];
            const brokenName = brokenItem
              ? tRef.current(`gear_items.${brokenItem.itemId}.name`)
              : tRef.current(`gear.${targetType}`);

            dispatch(
              setLossEvent({
                reason: 'tension',
                itemNames: [brokenName],
                overload: describeOverload(),
              }),
            );

            breakMutationRef.current.mutate({
              type: targetType,
              rodDamage: rodDamageRef.current,
              reelDamage: reelDamageRef.current,
            });
          },
          onPhaseChange: (phase, wasHooked, escapeReason) => {
            audioRef.current.onPhaseChange(phase);
            if (phase === 'escaped') {
              const { activeBait, isLure, hookName, baitName } =
                describeTackle();

              const { isHookLost, isBaitLost } = getEscapeLoss({
                isLure,
                wasHooked: !!wasHooked,
              });
              const isItemLost = isHookLost || isBaitLost;
              const reason = LOSS_BY_ESCAPE[escapeReason ?? 'slack'];
              GameEvents.emit('escaped', escapeReason ?? 'slack');

              if (!isItemLost && !isTaught()) {
                dispatch(
                  addToast({
                    message: tRef.current(`loss.${reason}.msg`, {
                      ...describeOverload(),
                    }),
                    type: 'warning',
                    duration: 5000,
                  }),
                );
              }

              if (
                isItemLost ||
                rodDamageRef.current > 0 ||
                reelDamageRef.current > 0
              ) {
                breakMutationRef.current.mutate({
                  type: isHookLost ? 'hook' : 'bait',
                  baitId: isItemLost ? activeBait : undefined,
                  rodDamage: rodDamageRef.current,
                  reelDamage: reelDamageRef.current,
                });

                if (isHookLost || (isBaitLost && !isTaught())) {
                  dispatch(
                    setLossEvent({
                      reason: isHookLost ? 'hook' : reason,
                      overload: describeOverload(),
                      itemNames: isHookLost
                        ? isLure
                          ? [hookName]
                          : [baitName, hookName]
                        : [baitName],
                    }),
                  );
                }
              }
            }
            GameEvents.emit('phase', phase);
            dispatch(setPhase(phase));
          },
          onCast: () => {
            audioRef.current.onCast();

            rodDamageRef.current = 0;
            reelDamageRef.current = 0;
          },
          onHookFish: (weight) => {
            hookedWeightRef.current = weight;
            shownWarningsRef.current.delete('overload');
          },
          onPlayerReeling: (isReeling) => {
            isReelingRef.current = isReeling;
            audioRef.current.onReelingState(isReeling);
            GameEvents.emit('playerReeling', isReeling);
          },
          onTimeOfDayChange: (tod) => {
            audioRef.current.onTimeOfDayChange(currentLakeId, tod);
          },
          canDebug: () => selectIsModerator(store.getState()),
          onDebugToggle: (visible) => setDebugActive(visible),
          onEchoSounderToggle: (visible) => setIsEchoSounderActive(visible),
          onGearDamaged: (rodDamage, reelDamage) => {
            rodDamageRef.current += rodDamage;
            reelDamageRef.current += reelDamage;
          },
          onSnagStart: () => {
            setIsSnagActive(true);
            GameEvents.emit('snagStart', null);
          },
          onSnagEnd: (success) => {
            setIsSnagActive(false);
            GameEvents.emit('snagEnd', success);
            if (!success) {
              audioRef.current.onLineBroke();
              const { activeBait, isLure, hookName, baitName } =
                describeTackle();

              dispatch(
                setLossEvent({
                  reason: 'snag',
                  itemNames: isLure ? [hookName] : [baitName, hookName],
                  lostMeters: 10,
                }),
              );

              breakMutationRef.current.mutate({
                type: 'line',
                baitId: activeBait,
                lostMeters: 10,
                rodDamage: rodDamageRef.current,
                reelDamage: reelDamageRef.current,
              });
            }
          },
          onHint: (hint) => {
            if (hint === 'run') {
              navigator.vibrate?.(60);
              if ((playerRef.current?.level ?? 1) > 5 || isTaught()) return;
            }
            const msgId = `hints.${hint}`;
            // Every time: else the player reels on and thinks the fish is there.
            if (hint.startsWith('strike')) {
              dispatch(
                addToast({ type: 'warning', message: tRef.current(msgId) }),
              );
              return;
            }
            if (shownWarningsRef.current.has(msgId)) return;
            shownWarningsRef.current.add(msgId);
            dispatch(addToast({ type: 'info', message: tRef.current(msgId) }));
          },
          onCastError: (msgId) => {
            // The cast goes on with a short line: once is enough.
            if (msgId === 'error.low_line') {
              if (shownWarningsRef.current.has(msgId)) return;
              shownWarningsRef.current.add(msgId);
              dispatch(
                addToast({ type: 'warning', message: tRef.current(msgId) }),
              );
              return;
            }
            // Else nothing is cast, and silence looks like a broken game. Of
            // equal errors only one is on the screen at a time.
            dispatch(addToast({ type: 'error', message: tRef.current(msgId) }));
          },
          onResetCast: (prevPhase) => {
            if (
              ['idle', 'caught', 'escaped', 'broken', 'snagged'].includes(
                prevPhase,
              )
            )
              return;

            const player = playerRef.current;
            if (!player) return;

            const activeBait = player.activeBait;
            const isLure = activeBait?.startsWith('lure_');
            const rodDamage = rodDamageRef.current;
            const reelDamage = reelDamageRef.current;

            // The wear is sent once, here: the next cast starts from zero.
            rodDamageRef.current = 0;
            reelDamageRef.current = 0;

            if (
              activeBait &&
              !isLure &&
              Math.random() < GAME_CHANCES.baitFallOffOnReset
            ) {
              breakMutationRef.current.mutate({
                type: 'bait',
                baitId: activeBait,
                rodDamage,
                reelDamage,
              });

              dispatch(
                addToast({
                  type: 'info',
                  message: tRef.current('game.bait_fell_off'),
                }),
              );
              return true;
            }

            // Reeling in early must still wear the gear.
            if (rodDamage > 0 || reelDamage > 0) {
              breakMutationRef.current.mutate({
                type: 'bait',
                rodDamage,
                reelDamage,
              });
            }
            return false;
          },
          onGroundbaitExpired: () => {
            dispatch(setThrownGroundbait(null));
            dispatch(
              addToast({
                type: 'info',
                message: tRef.current('game.groundbait_expired'),
              }),
            );
          },
        },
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

      const p = playerRef.current;
      if (p) applyPlayerToScene(scene, p);

      const { game: gameState } = store.getState();
      scene.setWeather(gameState.weather);
      scene.setBaseDepth(gameState.baseDepth);
      scene.setThrownGroundbait(gameState.thrownGroundbait);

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

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (store.getState().ui.screen !== 'game') return;

      if (e.target instanceof HTMLInputElement) {
        e.target.blur();
        return;
      }
      exitLakeRef.current();
    };

    window.addEventListener('keydown', handleKeyDown);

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
      window.removeEventListener('keydown', handleKeyDown);
      clearTimeout(resizeTimer);
      window.removeEventListener('resize', debouncedResize);
      window.removeEventListener('orientationchange', orientationHandler);
      gameRef.current?.destroy();
      gameRef.current = null;
      sceneRef.current = null;
    };
  }, [currentLakeId, dispatch, handleResize, isPlayerLoading]);

  useEffect(() => {
    if (player && sceneRef.current)
      applyPlayerToScene(sceneRef.current, player);
  }, [player]);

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
