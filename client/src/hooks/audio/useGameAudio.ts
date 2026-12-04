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

// ---------------------------------------------------------------------------
// SFX source URLs (resolved at build time by Vite)
// ---------------------------------------------------------------------------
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
  spinningDing: new URL('../../assets/music/spining_ding.mp3', import.meta.url)
    .href,
} as const;

type SfxKey = keyof typeof SFX_URLS;
type LoopKey = 'winding' | 'unwinding';

// ---------------------------------------------------------------------------
// Ambient tracks, decoded only while they play (minutes of PCM each)
// ---------------------------------------------------------------------------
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
  releaseOnStop: true,
});

// Active reel loops (so we can stop them)
const activeLoops: Partial<Record<LoopKey, IAudioLoop>> = {};

/**
 * Call from the first user gesture (the preloader's start button): starts
 * the audio context and decodes every short sound for instant playback.
 */
export function unlockAudio() {
  unlockAudioContext();
  preloadAudioBuffers([
    ...Object.values(SFX_URLS),
    UI_SOUND_URLS.ding,
    UI_SOUND_URLS.achievement,
  ]);
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------
export function useGameAudio(manageAmbient = true) {
  const ambientEnabled = useAppSelector((s) => s.settings.ambientEnabled);
  const weather = useAppSelector((s) => s.game.weather);

  const ambientEnabledRef = useRef(ambientEnabled !== false);
  const weatherRef = useRef(weather);
  const lakeAmbientUrlRef = useRef<string | null>(null);

  const currentPhaseRef = useRef<GamePhaseType>('idle');
  const unwindingTimeoutRef = useRef<number | null>(null);
  const playerReelingRef = useRef(false);
  const isFishPullingRef = useRef(false);

  // One ambient track at a time: rain replaces the lake's own sound.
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

  // -------------------------------------------------------------------------
  // Web Audio playback helpers
  // -------------------------------------------------------------------------

  const playOnce = useCallback((key: SfxKey) => {
    playOneShot(SFX_URLS[key]);
  }, []);

  /** Start a looping SFX (winding/unwinding) */
  const startLoop = useCallback((key: LoopKey) => {
    if (activeLoops[key]) return; // already playing
    const loop = startAudioLoop(SFX_URLS[key]);
    if (loop) activeLoops[key] = loop;
  }, []);

  /** Stop a looping SFX */
  const stopLoop = useCallback((key: LoopKey) => {
    activeLoops[key]?.stop();
    delete activeLoops[key];
  }, []);

  const stopAllLoops = useCallback(() => {
    if (unwindingTimeoutRef.current !== null) {
      window.clearTimeout(unwindingTimeoutRef.current);
      unwindingTimeoutRef.current = null;
    }
    stopLoop('winding');
    stopLoop('unwinding');
  }, [stopLoop]);

  // -------------------------------------------------------------------------
  // Public callbacks
  // -------------------------------------------------------------------------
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

  const onInterest = useCallback(
    (isSpinning: boolean) => {
      if (isSpinning) {
        playOnce('spinningDing');
      }
    },
    [playOnce],
  );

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
      playerReelingRef.current = playerReeling;
      const isReelingInFish = currentPhaseRef.current === 'reeling';
      const isRetrievingLure = currentPhaseRef.current === 'waiting';

      if (!isReelingInFish && !isRetrievingLure) return;

      if (unwindingTimeoutRef.current !== null) {
        window.clearTimeout(unwindingTimeoutRef.current);
        unwindingTimeoutRef.current = null;
      }

      if (playerReeling) {
        stopLoop('unwinding');
        startLoop('winding');
      } else {
        stopLoop('winding');
        if (isFishPullingRef.current) {
          unwindingTimeoutRef.current = window.setTimeout(() => {
            if (currentPhaseRef.current === 'reeling') {
              startLoop('unwinding');
            }
          }, 300);
        }
      }
    },
    [startLoop, stopLoop],
  );

  const onPhaseChange = useCallback(
    (phase: GamePhaseType) => {
      currentPhaseRef.current = phase;
      if (phase !== 'reeling') {
        stopAllLoops();
      }
      if (phase === 'reeling') {
        if (unwindingTimeoutRef.current !== null) {
          window.clearTimeout(unwindingTimeoutRef.current);
        }
        if (isFishPullingRef.current) {
          unwindingTimeoutRef.current = window.setTimeout(() => {
            if (currentPhaseRef.current === 'reeling') {
              startLoop('unwinding');
            }
          }, 300);
        }
      }
    },
    [stopAllLoops, startLoop],
  );

  const onTensionChange = useCallback(
    (
      _tension: number,
      _broken: boolean,
      _isOverloaded?: boolean,
      _escapeProgress?: number,
      isFishPulling?: boolean,
    ) => {
      isFishPullingRef.current = !!isFishPulling;

      if (!playerReelingRef.current && isFishPulling) {
        if (
          currentPhaseRef.current === 'reeling' &&
          !activeLoops.unwinding &&
          unwindingTimeoutRef.current === null
        ) {
          unwindingTimeoutRef.current = window.setTimeout(() => {
            if (
              currentPhaseRef.current === 'reeling' &&
              !playerReelingRef.current &&
              isFishPullingRef.current
            ) {
              startLoop('unwinding');
            }
            unwindingTimeoutRef.current = null;
          }, 200);
        }
      } else if (!isFishPulling || playerReelingRef.current) {
        stopLoop('unwinding');
        if (unwindingTimeoutRef.current) {
          window.clearTimeout(unwindingTimeoutRef.current);
          unwindingTimeoutRef.current = null;
        }
      }
    },
    [startLoop, stopLoop],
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
    onInterest,
  };
}
