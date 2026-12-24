import { useTranslation } from 'react-i18next';

import type { SupportedLanguageType } from '@/i18n';

import { useAppDispatch, useAppSelector } from '@/hooks/core/useAppStore';
import { useUpdateLanguageMutation } from '@/queries/player.queries';
import { updateSettings } from '@/store/slices/settingsSlice';
import { isIOS } from '@/common/utils/device.util';

/** The language of the interface, and of the account when somebody is in. */
export const useChangeLanguage = () => {
  const { i18n } = useTranslation();
  const dispatch = useAppDispatch();
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const { mutateAsync: saveOnServer } = useUpdateLanguageMutation();

  return async (language: SupportedLanguageType) => {
    if (language === i18n.language) return;

    if (isAuthenticated) {
      const saved = saveOnServer(language).catch(() => null);
      // iOS reloads the page with the new language (see i18n.ts). A request
      // still on its way would be lost, and the old language would come back.
      if (isIOS) await saved;
    }

    dispatch(updateSettings({ language }));
    await i18n.changeLanguage(language);
  };
};
