import { useEffect } from 'react';

import { useAppSelector } from '@/hooks/core/useAppStore';

import { TrackPlayer } from '@/common/media/audio-track-player';

const MENU_THEME_URL =
  'https://ysmdydtvfgtffymgillf.supabase.co/storage/v1/object/public/Game/sounds/ui/main_theme.mp3';

// Not `loop`: that one is for ambience, it trims the edges of the recording
// and mixes its end into its start. The theme plays whole, then again.
const musicPlayer = new TrackPlayer({
  bus: 'music',
  loop: false,
  fadeInSec: 1,
  fadeOutSec: 0.7,
  onEnded: () => musicPlayer.play(MENU_THEME_URL, 0.05),
});

function stopMusic() {
  musicPlayer.stop();
}

if (import.meta.hot) {
  import.meta.hot.dispose(stopMusic);
}

/**
 * useMenuAudio – App-level hook for the menu music. The volume is
 * the 'music' bus (AudioController); this only starts and stops the music.
 *
 * @param musicActive  Pass `false` to stop music (e.g. while in-game).
 */
export function useMenuAudio(musicActive = true) {
  const musicEnabled = useAppSelector((s) => s.settings.musicEnabled);

  useEffect(() => {
    if (musicActive && musicEnabled) {
      musicPlayer.play(MENU_THEME_URL);
    } else {
      stopMusic();
    }
  }, [musicActive, musicEnabled]);
}
