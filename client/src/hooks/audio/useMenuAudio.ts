import { useEffect } from 'react';

import { useAppSelector } from '@/hooks/core/useAppStore';

import {
  loadAudioBuffer,
  releaseAudioBuffer,
} from '@/common/media/audio-engine';
import { TrackPlayer } from '@/common/media/audio-track-player';

// ---------------------------------------------------------------------------
// Music playlist – tracks rotate after each one finishes
// ---------------------------------------------------------------------------
const MUSIC_URLS = [
  'https://ysmdydtvfgtffymgillf.supabase.co/storage/v1/object/public/Game/sounds/ui/main_theme_1.mp3',
  'https://ysmdydtvfgtffymgillf.supabase.co/storage/v1/object/public/Game/sounds/ui/main_theme_2.mp3',
  'https://ysmdydtvfgtffymgillf.supabase.co/storage/v1/object/public/Game/sounds/ui/main_theme_3.mp3',
];

let currentTrackIndex = Math.floor(Math.random() * MUSIC_URLS.length);

const getNextIndex = () => (currentTrackIndex + 1) % MUSIC_URLS.length;

const musicPlayer = new TrackPlayer({
  bus: 'music',
  loop: false,
  fadeInSec: 1,
  fadeOutSec: 0.7,
  onEnded: playNextTrack,
  // A track that does not load does not silence the menu: the next one plays.
  onFailed: playNextTrack,
});

function playNextTrack() {
  currentTrackIndex = getNextIndex();
  playCurrentTrack(0.05);
}

function playCurrentTrack(fadeInSec?: number) {
  musicPlayer.play(MUSIC_URLS[currentTrackIndex], fadeInSec);
  // The next track is decoded while this one plays: no gap between them.
  loadAudioBuffer(MUSIC_URLS[getNextIndex()]).catch(() => {});
}

function stopMusic() {
  musicPlayer.stop();
  releaseAudioBuffer(MUSIC_URLS[getNextIndex()]);
}

if (import.meta.hot) {
  import.meta.hot.dispose(stopMusic);
}

/**
 * useMenuAudio – App-level hook for the menu music playlist. The volume is
 * the 'music' bus (AudioController); this only starts and stops the music.
 *
 * @param musicActive  Pass `false` to stop music (e.g. while in-game).
 */
export function useMenuAudio(musicActive = true) {
  const musicEnabled = useAppSelector((s) => s.settings.musicEnabled);

  useEffect(() => {
    if (musicActive && musicEnabled) {
      playCurrentTrack();
    } else {
      stopMusic();
    }
  }, [musicActive, musicEnabled]);
}
