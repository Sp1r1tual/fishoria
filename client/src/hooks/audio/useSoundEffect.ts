import { useCallback } from 'react';

import { playOneShot } from '@/common/media/audio-engine';

export const UI_SOUND_URLS = {
  click: new URL('../../assets/music/click.wav', import.meta.url).href,
  ding: new URL('../../assets/music/ding.mp3', import.meta.url).href,
  achievement: new URL('../../assets/music/achievements.mp3', import.meta.url)
    .href,
} as const;

/**
 * A stable callback that plays a one-shot UI sound. The SFX setting is the
 * volume of the 'sfx' bus: off means the sound is not even started.
 */
function useSoundEffect(url: string) {
  return useCallback(() => playOneShot(url), [url]);
}

export const useClickSound = () => useSoundEffect(UI_SOUND_URLS.click);
export const useDingSound = () => useSoundEffect(UI_SOUND_URLS.ding);
export const useAchievementSound = () =>
  useSoundEffect(UI_SOUND_URLS.achievement);
