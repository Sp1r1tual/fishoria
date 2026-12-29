import { useState, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import type { IPlayerProfile } from '@/common/types';

import { useClickSound } from '@/hooks/audio/useSoundEffect';
import { useAppDispatch } from '@/hooks/core/useAppStore';
import { useIOSInputFix } from '@/hooks/ui/useIOSInputFix';

import { LineIcon } from '../UI/icons/LineIcon';
import { WoodyButton } from '../UI/buttons/WoodyButton/WoodyButton';
import { ProfileHero } from '../UI/modals/ProfileModal/ProfileHero';

import { useUpdateProfileMutation } from '@/queries/player.queries';
import { addToast } from '@/store/slices/uiSlice';

import { AvatarService } from '@/services/avatar.service';

import {
  AVATARS,
  isExternalAvatarUrl,
  resolveAvatarImg,
} from '@/common/utils/avatar.util';

import styles from './ProfileEdit.module.css';

interface ProfileEditFormProps {
  player: IPlayerProfile;
  onClose: () => void;
}

const MAX_NAME_LENGTH = 20;

export function ProfileEditForm({ player, onClose }: ProfileEditFormProps) {
  const playClick = useClickSound();
  const dispatch = useAppDispatch();
  const { t } = useTranslation();
  const updateProfileMutation = useUpdateProfileMutation();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { inputProps } = useIOSInputFix();

  const [username, setUsername] = useState(player.user.username || '');
  const [usernameError, setUsernameError] = useState<string | null>(null);

  const currentAvatar = player.user.avatar || 'profile_01.webp';
  const isCurrentExternal = isExternalAvatarUrl(currentAvatar);

  const [selectedAvatar, setSelectedAvatar] = useState(
    isCurrentExternal ? 'custom' : currentAvatar,
  );
  const [customPreview, setCustomPreview] = useState<string | null>(() => {
    if (isCurrentExternal) return currentAvatar;
    return localStorage.getItem(`last_custom_avatar_${player.user.id}`);
  });

  const [customPicture, setCustomPicture] = useState<Blob | null>(null);
  const [isPreparing, setIsPreparing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    if (customPreview && isExternalAvatarUrl(customPreview)) {
      localStorage.setItem(
        `last_custom_avatar_${player.user.id}`,
        customPreview,
      );
    }
  }, [customPreview, player.user.id]);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (!file) return;

    setUploadError(null);
    setIsPreparing(true);
    try {
      // At once, not on saving: by then a phone may have taken back the
      // access to a photo from its gallery.
      const picture = await AvatarService.prepare(file);
      setCustomPreview(URL.createObjectURL(picture));
      setCustomPicture(picture);
      setSelectedAvatar('custom');
    } catch (err: unknown) {
      setUploadError(t((err as Error).message));
    } finally {
      setIsPreparing(false);
      // Otherwise picking the same file again would change nothing.
      input.value = '';
    }
  };

  const handleSave = async () => {
    setUploadError(null);
    setUsernameError(null);

    const trimmedUsername = username.trim();

    if (
      trimmedUsername.length < 3 ||
      trimmedUsername.length > MAX_NAME_LENGTH
    ) {
      setUsernameError(t('profile.errorLength'));
      return;
    }

    const nameRegex = /^[a-zA-Z0-9а-яА-ЯёЁіІїЇєЄґҐ\s_-]+$/;
    if (!nameRegex.test(trimmedUsername)) {
      setUsernameError(t('profile.errorChars'));
      return;
    }

    let avatarValue = selectedAvatar;

    if (selectedAvatar === 'custom') {
      if (customPicture) {
        try {
          setIsUploading(true);
          const publicUrl = await AvatarService.upload(customPicture);
          avatarValue = publicUrl;
          setCustomPicture(null);
          setCustomPreview(publicUrl);
        } catch (err: unknown) {
          setUploadError(t((err as Error).message));
          return;
        } finally {
          setIsUploading(false);
        }
      } else if (customPreview) {
        avatarValue = customPreview;
      }
    }

    updateProfileMutation.mutate(
      { username: trimmedUsername, avatar: avatarValue },
      {
        onSuccess: () => {
          dispatch(
            addToast({ type: 'success', message: t('profile.savedSuccess') }),
          );
          onClose();
        },
      },
    );
  };

  const isPending =
    updateProfileMutation.isPending || isUploading || isPreparing;

  const hasChanges =
    username.trim() !== (player.user.username || '') ||
    (selectedAvatar === 'custom' &&
      (customPicture !== null || !isCurrentExternal)) ||
    (selectedAvatar !== 'custom' && selectedAvatar !== currentAvatar);

  const avatars = [
    ...AVATARS.map(({ id, img }, index) => ({
      id,
      img,
      label: `${t('profile.avatar')} ${index + 1}`,
    })),
    ...(customPreview
      ? [{ id: 'custom', img: customPreview, label: t('profile.ownAvatar') }]
      : []),
  ];

  const chooseAvatar = (id: string) => {
    playClick();
    setSelectedAvatar(id);
  };

  return (
    <form
      className={styles.form}
      onSubmit={(e) => {
        e.preventDefault();
        void handleSave();
      }}
    >
      <ProfileHero
        avatar={
          selectedAvatar === 'custom' && customPreview
            ? customPreview
            : resolveAvatarImg(selectedAvatar)
        }
        username={username.trim() || '…'}
        role={player.user.role || 'PLAYER'}
      />

      <div className={styles.group}>
        <label htmlFor="profile-username" className={styles.label}>
          {t('profile.name')}
          <span>
            {username.length} / {MAX_NAME_LENGTH}
          </span>
        </label>
        <input
          id="profile-username"
          name="username"
          className={styles.input}
          value={username}
          onChange={(e) => {
            setUsername(e.target.value);
            if (usernameError) setUsernameError(null);
          }}
          {...inputProps}
          placeholder={t('profile.namePlaceholder')}
          disabled={isPending}
          autoComplete="off"
          maxLength={MAX_NAME_LENGTH}
          aria-invalid={!!usernameError}
          aria-describedby={
            usernameError ? 'profile-username-error' : undefined
          }
        />
        {usernameError && (
          <p id="profile-username-error" role="alert" className={styles.error}>
            {usernameError}
          </p>
        )}
      </div>

      <div className={styles.group}>
        <span id="profile-avatar-label" className={styles.label}>
          {t('profile.avatar')}
        </span>
        <div
          className={styles.avatars}
          role="group"
          aria-labelledby="profile-avatar-label"
        >
          {avatars.map(({ id, img, label }) => (
            <button
              key={id}
              type="button"
              className={styles.avatar}
              aria-pressed={selectedAvatar === id}
              aria-label={label}
              disabled={isPending}
              onClick={() => chooseAvatar(id)}
            >
              <img src={img} alt="" referrerPolicy="no-referrer" />
            </button>
          ))}

          <button
            type="button"
            className={`${styles.avatar} ${styles.upload}`}
            aria-label={t('profile.uploadAvatar')}
            title={t('profile.uploadAvatar')}
            disabled={isPending}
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

        {uploadError && (
          <p role="alert" className={styles.error}>
            {uploadError}
          </p>
        )}
        <p className={styles.note}>
          {t('profile.avatarErrors.avatarNotice')}
          <Link to="/terms">{t('profile.avatarErrors.avatarNoticeLink')}</Link>
        </p>
      </div>

      <div className={styles.actions}>
        <WoodyButton
          type="button"
          variant="brown"
          label={t('nav.back')}
          onClick={onClose}
          disabled={isPending}
        />
        <WoodyButton
          type="submit"
          variant="green"
          label={
            isUploading || isPreparing
              ? t('profile.uploading')
              : isPending
                ? t('profile.processing')
                : t('profile.save')
          }
          disabled={isPending || !hasChanges || !username.trim()}
        />
      </div>
    </form>
  );
}
