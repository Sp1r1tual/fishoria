import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { IPlayerProfile } from '@/common/types';

import { useAppDispatch } from '@/hooks/core/useAppStore';
import { useIOSInputFix } from '@/hooks/ui/useIOSInputFix';

import { WoodyButton } from '../UI/buttons/WoodyButton/WoodyButton';
import { ProfileHero } from '../UI/modals/ProfileModal/ProfileHero';
import { AvatarPicker } from './AvatarPicker';
import { useAvatarChoice } from './useAvatarChoice';

import { useUpdateProfileMutation } from '@/queries/player.queries';
import { addToast } from '@/store/slices/uiSlice';

import { USERNAME_LENGTH } from '@/common/utils/auth-rules.util';

import styles from './ProfileEdit.module.css';

interface ProfileEditFormProps {
  player: IPlayerProfile;
  onClose: () => void;
}

const NAME_CHARS = /^[a-zA-Z0-9а-яА-ЯёЁіІїЇєЄґҐ\s_-]+$/;

const getNameError = (name: string) => {
  const { min, max } = USERNAME_LENGTH;
  if (name.length < min || name.length > max) return 'profile.errorLength';
  return NAME_CHARS.test(name) ? null : 'profile.errorChars';
};

export function ProfileEditForm({ player, onClose }: ProfileEditFormProps) {
  const dispatch = useAppDispatch();
  const { t } = useTranslation();
  const updateProfileMutation = useUpdateProfileMutation();
  const { inputProps } = useIOSInputFix();
  const avatar = useAvatarChoice(player.user);

  const [username, setUsername] = useState(player.user.username || '');
  const [usernameError, setUsernameError] = useState<string | null>(null);

  const name = username.trim();
  const isPending = updateProfileMutation.isPending || avatar.isLoading;
  const hasChanges = name !== (player.user.username || '') || avatar.isChanged;

  const handleSave = async () => {
    const errorKey = getNameError(name);
    setUsernameError(errorKey && t(errorKey));
    if (errorKey) return;

    const avatarValue = await avatar.upload();
    if (avatarValue === null) return;

    updateProfileMutation.mutate(
      { username: name, avatar: avatarValue },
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

  return (
    <form
      className={styles.form}
      onSubmit={(e) => {
        e.preventDefault();
        void handleSave();
      }}
    >
      <ProfileHero
        avatar={avatar.img}
        username={name || '…'}
        role={player.user.role || 'PLAYER'}
      />

      <div className={styles.group}>
        <label htmlFor="profile-username" className={styles.label}>
          {t('profile.name')}
          <span>
            {username.length} / {USERNAME_LENGTH.max}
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
          maxLength={USERNAME_LENGTH.max}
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

      <AvatarPicker choice={avatar} disabled={isPending} />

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
            avatar.isLoading
              ? t('profile.uploading')
              : isPending
                ? t('profile.processing')
                : t('profile.save')
          }
          disabled={isPending || !hasChanges || !name}
        />
      </div>
    </form>
  );
}
