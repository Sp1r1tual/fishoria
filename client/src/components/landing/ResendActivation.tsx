import { useTranslation } from 'react-i18next';

import { useResendActivationMutation } from '@/queries/auth.queries';
import { getAuthErrorText } from '@/common/utils/auth-error.util';

import { AuthNotice } from './AuthNotice';

import styles from './AuthForm.module.css';

export const ResendActivation = ({ email }: { email: string }) => {
  const { t, i18n } = useTranslation();
  const { mutate, isPending, isSuccess, error } = useResendActivationMutation();

  if (isSuccess) {
    return (
      <AuthNotice type="success">
        {t('landing.auth.activationResent')}
      </AuthNotice>
    );
  }

  return (
    <>
      {error && (
        <AuthNotice type="error">{getAuthErrorText(t, error)}</AuthNotice>
      )}
      <button
        type="button"
        className={styles.link}
        disabled={isPending}
        onClick={() => mutate({ email, language: i18n.language })}
      >
        {isPending ? t('common.loading') : t('landing.auth.resendActivation')}
      </button>
    </>
  );
};
