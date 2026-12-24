import { useTranslation } from 'react-i18next';

import { DefaultButton } from '@/components/UI/buttons/DefaultButton/DefaultButton';

import { AuthService } from '@/services/auth.service';

import googleIcon from '@/assets/landing/google.webp';

export const GoogleButton = () => {
  const { t, i18n } = useTranslation();

  return (
    <DefaultButton
      variant="google"
      size="lg"
      icon={googleIcon}
      playSound={false}
      type="button"
      onClick={() => AuthService.googleLogin(i18n.language)}
    >
      {t('landing.auth.google')}
    </DefaultButton>
  );
};
