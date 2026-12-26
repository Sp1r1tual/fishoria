import { useTranslation } from 'react-i18next';

import { useClickSound } from '@/hooks/audio/useSoundEffect';

import { AudioSlider } from './AudioSlider';
import { SettingToggle } from './SettingToggle';

import { useAppDispatch, useAppSelector } from '@/hooks/core/useAppStore';
import { updateSettings } from '@/store/slices/settingsSlice';

import { isIOS } from '@/common/utils/device.util';

import { SectionHeader } from '../UI/SectionHeader/SectionHeader';

import styles from './Settings.module.css';

export function AudioSection() {
  const dispatch = useAppDispatch();
  const { t } = useTranslation();
  const playClick = useClickSound();

  const musicEnabled = useAppSelector((s) => s.settings.musicEnabled);
  const sfxEnabled = useAppSelector((s) => s.settings.sfxEnabled);
  const ambientEnabled = useAppSelector(
    (s) => s.settings.ambientEnabled !== false,
  );
  const musicVolume = useAppSelector((s) => s.settings.musicVolume);
  const sfxVolume = useAppSelector((s) => s.settings.sfxVolume);
  const ambientVolume = useAppSelector((s) => s.settings.ambientVolume ?? 60);

  const channels = [
    {
      id: 'music',
      label: t('settings.music'),
      isEnabled: musicEnabled,
      volume: musicVolume,
      onToggle: (isOn: boolean) =>
        dispatch(updateSettings({ musicEnabled: isOn })),
      onVolumeChange: (volume: number) =>
        dispatch(updateSettings({ musicVolume: volume })),
    },
    {
      id: 'sfx',
      label: t('settings.soundEffects'),
      isEnabled: sfxEnabled,
      volume: sfxVolume,
      onToggle: (isOn: boolean) =>
        dispatch(updateSettings({ sfxEnabled: isOn })),
      onVolumeChange: (volume: number) =>
        dispatch(updateSettings({ sfxVolume: volume })),
      // The music and the nature are heard while the slider moves, the effects
      // are not: a click shows how loud they are now.
      onRelease: playClick,
    },
    {
      id: 'ambient',
      label: t('settings.ambientSounds'),
      isEnabled: ambientEnabled,
      volume: ambientVolume,
      onToggle: (isOn: boolean) =>
        dispatch(updateSettings({ ambientEnabled: isOn })),
      onVolumeChange: (volume: number) =>
        dispatch(updateSettings({ ambientVolume: volume })),
    },
  ];

  return (
    <section className={`panel ${styles.section}`}>
      <SectionHeader title={t('settings.audio')} />

      {channels.map((channel) => (
        <div key={channel.id} className={styles.channel}>
          <SettingToggle
            id={`${channel.id}-enabled`}
            label={channel.label}
            isChecked={channel.isEnabled}
            onChange={channel.onToggle}
            value={channel.isEnabled ? `${channel.volume}%` : undefined}
          />
          <AudioSlider
            id={`${channel.id}-volume`}
            label={t('settings.volume', { name: channel.label })}
            value={channel.volume}
            isEnabled={channel.isEnabled}
            onVolumeChange={channel.onVolumeChange}
            onRelease={channel.onRelease}
          />
        </div>
      ))}

      {isIOS && (
        <div className={styles.note}>{t('settings.iosAudioWarning')}</div>
      )}
    </section>
  );
}
