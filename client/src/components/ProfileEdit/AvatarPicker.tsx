import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { useClickSound } from '@/hooks/audio/useSoundEffect';

import { LineIcon } from '../UI/icons/LineIcon';
import type { useAvatarChoice } from './useAvatarChoice';

import styles from './ProfileEdit.module.css';

interface IAvatarPickerProps {
  choice: ReturnType<typeof useAvatarChoice>;
  disabled: boolean;
}

export function AvatarPicker({ choice, disabled }: IAvatarPickerProps) {
  const { t } = useTranslation();
  const playClick = useClickSound();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    await choice.takePicture(file);
    // Otherwise picking the same file again would change nothing.
    input.value = '';
  };

  return (
    <div className={styles.group}>
      <span id="profile-avatar-label" className={styles.label}>
        {t('profile.avatar')}
      </span>
      <div
        className={styles.avatars}
        role="group"
        aria-labelledby="profile-avatar-label"
      >
        {choice.options.map(({ id, img, label }) => (
          <button
            key={id}
            type="button"
            className={styles.avatar}
            aria-pressed={choice.selected === id}
            aria-label={label}
            disabled={disabled}
            onClick={() => {
              playClick();
              choice.select(id);
            }}
          >
            <img src={img} alt="" referrerPolicy="no-referrer" />
          </button>
        ))}

        <button
          type="button"
          className={`${styles.avatar} ${styles.upload}`}
          aria-label={t('profile.uploadAvatar')}
          title={t('profile.uploadAvatar')}
          disabled={disabled}
          onClick={() => {
            playClick();
            fileInputRef.current?.click();
          }}
        >
          <LineIcon>
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" />
          </LineIcon>
          <span className={styles.uploadLabel}>
            {t('profile.uploadAvatar')}
          </span>
        </button>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        hidden
        onChange={(e) => void handleFileSelect(e)}
      />

      {choice.error && (
        <p role="alert" className={styles.error}>
          {choice.error}
        </p>
      )}
      <p className={styles.note}>
        {t('profile.avatarErrors.avatarNotice')}
        <Link to="/terms">{t('profile.avatarErrors.avatarNoticeLink')}</Link>
      </p>
    </div>
  );
}
