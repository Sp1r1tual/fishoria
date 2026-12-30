import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { IPlayerProfile } from '@/common/types';

import { AvatarService } from '@/services/avatar.service';

import {
  AVATARS,
  isExternalAvatarUrl,
  resolveAvatarImg,
} from '@/common/utils/avatar.util';

const OWN = 'custom';

/** The avatar in the form: one of those in the game, or a picture of one's own. */
export function useAvatarChoice({ id, avatar }: IPlayerProfile['user']) {
  const { t } = useTranslation();
  const current = avatar || 'profile_01.webp';
  const isOwnNow = isExternalAvatarUrl(current);
  const lastOwnKey = `last_custom_avatar_${id}`;

  const [selected, setSelected] = useState(isOwnNow ? OWN : current);
  const [ownImg, setOwnImg] = useState<string | null>(() =>
    isOwnNow ? current : localStorage.getItem(lastOwnKey),
  );
  const [newPicture, setNewPicture] = useState<Blob | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (ownImg && isExternalAvatarUrl(ownImg)) {
      localStorage.setItem(lastOwnKey, ownImg);
    }
  }, [ownImg, lastOwnKey]);

  const load = async (action: () => Promise<void>) => {
    setError(null);
    setIsLoading(true);
    try {
      await action();
      return true;
    } catch (err: unknown) {
      setError(t((err as Error).message));
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  // At once, not on saving: by then a phone may have taken back the access to
  // a photo from its gallery.
  const takePicture = (file: File) =>
    load(async () => {
      const picture = await AvatarService.prepare(file);
      setOwnImg(URL.createObjectURL(picture));
      setNewPicture(picture);
      setSelected(OWN);
    });

  /** What to save, or null when the picture has not been taken. */
  const upload = async (): Promise<string | null> => {
    setError(null);
    if (selected !== OWN) return selected;
    if (!newPicture) return ownImg ?? selected;

    let url = '';
    const isDone = await load(async () => {
      url = await AvatarService.upload(newPicture);
      setNewPicture(null);
      setOwnImg(url);
    });
    return isDone ? url : null;
  };

  const options = AVATARS.map((option, index) => ({
    ...option,
    label: `${t('profile.avatar')} ${index + 1}`,
  }));
  if (ownImg) {
    options.push({ id: OWN, img: ownImg, label: t('profile.ownAvatar') });
  }

  return {
    options,
    selected,
    select: setSelected,
    img: selected === OWN && ownImg ? ownImg : resolveAvatarImg(selected),
    isChanged:
      selected === OWN
        ? newPicture !== null || !isOwnNow
        : selected !== current,
    isLoading,
    error,
    takePicture,
    upload,
  };
}
