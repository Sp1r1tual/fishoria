import { useEffect, useRef, useCallback } from 'react';

import type { GamePhaseType, TimeOfDayType } from '@/common/types';

import { UI_SOUND_URLS } from './useSoundEffect';

import { useAppSelector } from '@/hooks/core/useAppStore';

import {
  playOneShot,
  preloadAudioBuffers,
  startAudioLoop,
  unlockAudioContext,
  type IAudioLoop,
} from '@/common/media/audio-engine';
import { TrackPlayer } from '@/common/media/audio-track-player';

const SFX_URLS = {
  casting: new URL('../../assets/music/casting.mp3', import.meta.url).href,
  fishingBell: new URL('../../assets/music/fishing-bell.mp3', import.meta.url)
    .href,
  hauling: new URL('../../assets/music/hauling_fish.mp3', import.meta.url).href,
  winding: new URL('../../assets/music/reel_winding.mp3', import.meta.url).href,
  unwinding: new URL('../../assets/music/reel_unwinding.mp3', import.meta.url)
    .href,
  purchase: new URL('../../assets/music/metal_coin_rattle.mp3', import.meta.url)
    .href,
  click: UI_SOUND_URLS.click,
} as const;

type SfxKey = keyof typeof SFX_URLS;

const SFX_LEVELS: Partial<Record<SfxKey, number>> = {
  purchase: 0.6,
};

/**
 * The reel is what a fight sounds like: it grows with the tension. A lure led
 * in still water turns it quietly, and a fish that takes line drowns it out.
 */
const REEL_LEVELS = {
  retrieve: 0.4,
  winding: { calm: 0.6, full: 1 },
  windingOnRun: 0.6,
  unwinding: { calm: 0.7, full: 1 },
};

const getLevel = (
  { calm, full }: { calm: number; full: number },
  tension: number,
) => calm + (full - calm) * Math.min(1, tension);

const UNWINDING_DELAY_MS = 80;
type LoopKey = 'winding' | 'unwinding';

const SCENES_URL =
  'https://ysmdydtvfgtffymgillf.supabase.co/storage/v1/object/public/Game/sounds/scenes';

const AMBIENT_URLS: Record<string, string> = {
  forest_lake_day: `${SCENES_URL}/forest_lake_day.mp3`,
  forest_lake_night: `${SCENES_URL}/forest_lake_night.mp3`,
  fish_farm_day: `${SCENES_URL}/resirvour_day.mp3`,
  fish_farm_night: `${SCENES_URL}/resirvour_night.mp3`,
  pasture_canal_day: `${SCENES_URL}/pasture_canal_day.mp3`,
  pasture_canal_night: `${SCENES_URL}/pasture_canal_night.mp3`,
  city_lake_day: `${SCENES_URL}/city_lake_day.mp3`,
  city_lake_night: `${SCENES_URL}/city_lake_night.mp3`,
  mountain_river_day: `${SCENES_URL}/forest_lake_day.mp3`,
  mountain_river_night: `${SCENES_URL}/forest_lake_night.mp3`,
  black_sea_day: `${SCENES_URL}/black_sea_day.mp3`,
  black_sea_night: `${SCENES_URL}/black_sea_night.mp3`,
};
const RAIN_URL = `${SCENES_URL}/rain.mp3`;

const ambientPlayer = new TrackPlayer({
  bus: 'ambient',
  loop: true,
  fadeInSec: 1.5,
  fadeOutSec: 1.5,
});

const activeLoops: Partial<Record<LoopKey, IAudioLoop>> = {};

export function unlockAudio() {
  unlockAudioContext();
  preloadAudioBuffers([
    ...Object.values(SFX_URLS),
    UI_SOUND_URLS.ding,
    UI_SOUND_URLS.achievement,
  ]);
}

export function useGameAudio(manageAmbient = true) {
  const ambientEnabled = useAppSelector((s) => s.settings.ambientEnabled);
  const weather = useAppSelector((s) => s.game.weather);

  const ambientEnabledRef = useRef(ambientEnabled !== false);
  const weatherRef = useRef(weather);
  const lakeAmbientUrlRef = useRef<string | null>(null);

  const currentPhaseRef = useRef<GamePhaseType>('idle');
  const unwindingTimeoutRef = useRef<number | null>(null);

  const syncAmbient = useCallback(() => {
    if (!manageAmbient) return;
    if (!ambientEnabledRef.current) {
      ambientPlayer.stop();
      return;
    }
    ambientPlayer.play(
      weatherRef.current === 'rain' ? RAIN_URL : lakeAmbientUrlRef.current,
    );
  }, [manageAmbient]);

  useEffect(() => {
    ambientEnabledRef.current = ambientEnabled !== false;
    weatherRef.current = weather;
    syncAmbient();
  }, [ambientEnabled, weather, syncAmbient]);

  const playOnce = useCallback((key: SfxKey) => {
    playOneShot(SFX_URLS[key], SFX_LEVELS[key]);
  }, []);

  const startLoop = useCallback((key: LoopKey, level: number) => {
    if (activeLoops[key]) return;
    const loop = startAudioLoop(SFX_URLS[key], level);
    if (loop) activeLoops[key] = loop;
  }, []);

  const stopLoop = useCallback((key: LoopKey) => {
    activeLoops[key]?.stop();
    delete activeLoops[key];
  }, []);

  const stopUnwinding = useCallback(() => {
    if (unwindingTimeoutRef.current !== null) {
      window.clearTimeout(unwindingTimeoutRef.current);
      unwindingTimeoutRef.current = null;
    }
    stopLoop('unwinding');
  }, [stopLoop]);

  const scheduleUnwinding = useCallback(() => {
    if (activeLoops.unwinding || unwindingTimeoutRef.current !== null) return;
    unwindingTimeoutRef.current = window.setTimeout(() => {
      unwindingTimeoutRef.current = null;
      startLoop('unwinding', REEL_LEVELS.unwinding.calm);
    }, UNWINDING_DELAY_MS);
  }, [startLoop]);

  const stopAllLoops = useCallback(() => {
    stopLoop('winding');
    stopUnwinding();
  }, [stopLoop, stopUnwinding]);

  const onCast = useCallback(() => {
    stopAllLoops();
    playOnce('casting');
  }, [playOnce, stopAllLoops]);

  const lastBellTimeRef = useRef(0);
  const playBell = useCallback(() => {
    const now = Date.now();
    if (now - lastBellTimeRef.current < 500) return;
    lastBellTimeRef.current = now;
    playOnce('fishingBell');
  }, [playOnce]);

  const onBite = useCallback(() => {
    playBell();
  }, [playBell]);

  const onCatch = useCallback(() => {
    stopAllLoops();
    playOnce('hauling');
  }, [playOnce, stopAllLoops]);

  const onLineBroke = useCallback(() => {
    stopAllLoops();
  }, [stopAllLoops]);

  const onPurchase = useCallback(() => {
    playOnce('purchase');
  }, [playOnce]);

  const onClick = useCallback(() => {
    playOnce('click');
  }, [playOnce]);

  const onReelingState = useCallback(
    (playerReeling: boolean) => {
      const isReelingInFish = currentPhaseRef.current === 'reeling';
      const isRetrievingLure = currentPhaseRef.current === 'waiting';

      if (!isReelingInFish && !isRetrievingLure) return;

      if (!playerReeling) {
        stopLoop('winding');
        return;
      }
      startLoop(
        'winding',
        isReelingInFish ? REEL_LEVELS.winding.calm : REEL_LEVELS.retrieve,
      );
    },
    [startLoop, stopLoop],
  );

  const onPhaseChange = useCallback(
    (phase: GamePhaseType) => {
      currentPhaseRef.current = phase;
      if (phase !== 'reeling') stopAllLoops();
    },
    [stopAllLoops],
  );

  const onTensionChange = useCallback(
    (
      tension: number,
      _broken: boolean,
      _isOverloaded?: boolean,
      _escapeProgress?: number,
      isFishPulling?: boolean,
    ) => {
      if (!isFishPulling) {
        stopUnwinding();
      } else if (currentPhaseRef.current === 'reeling') {
        scheduleUnwinding();
      }
      if (currentPhaseRef.current === 'reeling') {
        activeLoops.winding?.setRate(1.12 - tension * 0.42);
        activeLoops.unwinding?.setRate(0.85 + tension * 0.55);
        activeLoops.winding?.setLevel(
          getLevel(REEL_LEVELS.winding, tension) *
            (isFishPulling ? REEL_LEVELS.windingOnRun : 1),
        );
        activeLoops.unwinding?.setLevel(
          getLevel(REEL_LEVELS.unwinding, tension),
        );
      }
    },
    [scheduleUnwinding, stopUnwinding],
  );

  const onTimeOfDayChange = useCallback(
    (lakeId: string | null, tod: TimeOfDayType | null) => {
      if (!manageAmbient || !lakeId || !tod) return;
      const trackKey = `${lakeId}_${tod === 'night' ? 'night' : 'day'}`;
      lakeAmbientUrlRef.current = AMBIENT_URLS[trackKey] ?? null;
      syncAmbient();
    },
    [syncAmbient, manageAmbient],
  );

  useEffect(() => {
    return () => {
      if (manageAmbient) {
        stopAllLoops();
        ambientPlayer.stop();
        lakeAmbientUrlRef.current = null;
      }
    };
  }, [stopAllLoops, manageAmbient]);

  return {
    onCast,
    onBite,
    onCatch,
    onPurchase,
    onClick,
    onLineBroke,
    onReelingState,
    onPhaseChange,
    onTensionChange,
    onTimeOfDayChange,
  };
}
