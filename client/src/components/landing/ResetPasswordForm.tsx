import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import { useNavigate, useSearchParams } from 'react-router';

import type { AuthModeType } from '@/common/types';

import { DefaultButton } from '@/components/UI/buttons/DefaultButton/DefaultButton';
import { Spinner } from '@/components/UI/Spinner/Spinner';

import {
  useResetPasswordMutation,
  useResetTokenQuery,
} from '@/queries/auth.queries';
import { useAppSelector } from '@/hooks/core/useAppStore';
import { useLogout } from '@/hooks/core/useLogout';
import { getAuthErrorText, isAuthError } from '@/common/utils/auth-error.util';
import {
  PASSWORD_LENGTH,
  passwordRules,
  repeatRules,
} from '@/common/utils/auth-rules.util';

import { AuthForm } from './AuthForm';
import { AuthMessage } from './AuthMessage';
import { AuthNotice } from './AuthNotice';
import { PasswordField } from './PasswordField';

import styles from './AuthForm.module.css';

export const ResetPasswordForm = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { logout } = useLogout();
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm({ defaultValues: { password: '', confirmPassword: '' } });

  const link = useResetTokenQuery(token);
  const { mutate, isPending, isSuccess, error } = useResetPasswordMutation(
    () => {
      // A new password ends every session on the server, this one too.
      if (isAuthenticated) void logout(false);
    },
  );

  const openLanding = (authMode: AuthModeType) =>
    navigate('/welcome', { state: { authMode } });

  if (isSuccess) {
    return (
      <AuthMessage icon="done" title={t('landing.resetPassword.successTitle')}>
        <p className={styles.text} role="status">
          {t('landing.resetPassword.successText')}
        </p>
        <DefaultButton
          size="lg"
          className={styles.submit}
          playSound={false}
          onClick={() => openLanding('login')}
        >
          {t('landing.auth.login')}
        </DefaultButton>
      </AuthMessage>
    );
  }

  if (link.isLoading) return <Spinner size="lg" className={styles.checking} />;

  // Only a refusal: when the server does not answer, the form still opens, and
  // the link is checked again with the new password.
  const isLinkDead =
    !token ||
    isAuthError(link.error, 'invalidResetToken') ||
    isAuthError(error, 'invalidResetToken');

  if (isLinkDead) {
    return (
      <AuthMessage icon="link" title={t('landing.resetPassword.title')}>
        <AuthNotice type="error">
          {t('landing.auth.errors.invalidResetToken')}
        </AuthNotice>
        <DefaultButton
          size="lg"
          className={styles.submit}
          playSound={false}
          onClick={() => openLanding('forgot')}
        >
          {t('landing.resetPassword.requestNew')}
        </DefaultButton>
        <button
          type="button"
          className={styles.link}
          onClick={() => openLanding('login')}
        >
          {t('landing.auth.backToLogin')}
        </button>
      </AuthMessage>
    );
  }

  return (
    <AuthForm
      title={t('landing.resetPassword.title')}
      submitText={t('landing.resetPassword.submit')}
      isPending={isPending}
      onSubmit={handleSubmit(({ password }) => mutate({ token, password }))}
    >
      {error && (
        <AuthNotice type="error">{getAuthErrorText(t, error)}</AuthNotice>
      )}

      {/* Tells the player and the password manager whose password it is. */}
      {link.data && (
        <input
          className={styles.account}
          type="email"
          autoComplete="username"
          aria-label={t('landing.login.email')}
          value={link.data.email}
          readOnly
        />
      )}

      <PasswordField
        label={t('landing.login.password')}
        error={errors.password}
        length={PASSWORD_LENGTH}
        hint={t('landing.register.passwordHint', {
          count: PASSWORD_LENGTH.min,
        })}
        autoComplete="new-password"
        {...register('password', passwordRules)}
      />
      <PasswordField
        label={t('landing.register.confirmPassword')}
        error={errors.confirmPassword}
        autoComplete="new-password"
        {...register(
          'confirmPassword',
          repeatRules(() => getValues('password')),
        )}
      />
    </AuthForm>
  );
};
