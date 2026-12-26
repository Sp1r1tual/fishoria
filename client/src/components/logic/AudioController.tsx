import { useEffect } from 'react';
import { useLocation } from 'react-router';

import { useMenuAudio } from '@/hooks/audio/useMenuAudio';
import { useAppSelector } from '@/hooks/core/useAppStore';

import { setBusVolume } from '@/common/media/audio-engine';

interface IAudioControllerProps {
  /** The menu is open: before that the volumes are set, but no music. */
  isMenuReady: boolean;
}

export function AudioController({ isMenuReady }: IAudioControllerProps) {
  const location = useLocation();
  const screen = useAppSelector((s) => s.ui.screen);
  const isInGame =
    location.pathname === '/' &&
    (screen === 'game' || screen === 'inventory' || screen === 'gear');

  useMenuAudio(isMenuReady && !isInGame);

  // The settings are the volumes of the three buses: the single source of
  // truth for every sound in the game.
  const musicEnabled = useAppSelector((s) => s.settings.musicEnabled);
  const musicVolume = useAppSelector((s) => s.settings.musicVolume);
  const sfxEnabled = useAppSelector((s) => s.settings.sfxEnabled);
  const sfxVolume = useAppSelector((s) => s.settings.sfxVolume);
  const ambientEnabled = useAppSelector((s) => s.settings.ambientEnabled);
  const ambientVolume = useAppSelector((s) => s.settings.ambientVolume);

  useEffect(() => {
    setBusVolume('music', musicEnabled ? musicVolume / 100 : 0);
  }, [musicEnabled, musicVolume]);

  useEffect(() => {
    setBusVolume('sfx', sfxEnabled ? sfxVolume / 100 : 0);
  }, [sfxEnabled, sfxVolume]);

  useEffect(() => {
    setBusVolume(
      'ambient',
      ambientEnabled !== false ? (ambientVolume ?? 60) / 100 : 0,
    );
  }, [ambientEnabled, ambientVolume]);

  return null;
}
