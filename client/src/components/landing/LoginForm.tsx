import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import { useSearchParams } from 'react-router';

import type { ILoginData, ILoginResponse } from '@/common/types';

import { useLoginMutation } from '@/queries/auth.queries';
import { getAuthErrorText, isAuthError } from '@/common/utils/auth-error.util';
import { emailRules, requiredRules } from '@/common/utils/auth-rules.util';

import { AuthField } from './AuthField';
import { AuthForm } from './AuthForm';
import { AuthNotice } from './AuthNotice';
import { GoogleButton } from './GoogleButton';
import { PasswordField } from './PasswordField';
import { ResendActivation } from './ResendActivation';

import styles from './AuthForm.module.css';

interface LoginFormProps {
  /** The address typed in another form. */
  email: string;
  onBack: () => void;
  onForgotPassword: (email: string) => void;
  onRegister: () => void;
  onSuccess: (data: ILoginResponse) => void;
}

export const LoginForm = ({
  email,
  onBack,
  onForgotPassword,
  onRegister,
  onSuccess,
}: LoginFormProps) => {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<ILoginData>({ defaultValues: { email, password: '' } });

  const { mutate, isPending, isIdle, error, variables } =
    useLoginMutation(onSuccess);

  return (
    <AuthForm
      title={t('landing.login.title')}
      submitText={t('landing.auth.login')}
      isPending={isPending}
      onSubmit={handleSubmit((data) => mutate(data))}
      onBack={onBack}
      footer={
        <p className={styles.switch}>
          {t('landing.auth.noAccount')}{' '}
          <button type="button" className={styles.link} onClick={onRegister}>
            {t('landing.auth.register')}
          </button>
        </p>
      }
    >
      {/* How the link from the letter worked. */}
      {isIdle && searchParams.get('activated') === 'true' && (
        <AuthNotice type="success">{t('landing.auth.activated')}</AuthNotice>
      )}
      {isIdle && searchParams.get('activationError') === 'true' && (
        <AuthNotice type="error">
          {t('landing.auth.errors.invalidActivationLink')}
        </AuthNotice>
      )}

      {error && (
        <AuthNotice type="error">{getAuthErrorText(t, error)}</AuthNotice>
      )}
      {isAuthError(error, 'googleAccount') && <GoogleButton />}
      {isAuthError(error, 'emailNotActivated') && variables && (
        <ResendActivation email={variables.email} />
      )}

      <AuthField
        label={t('landing.login.email')}
        error={errors.email}
        type="email"
        autoComplete="username"
        placeholder="mail@example.com"
        {...register('email', emailRules)}
      />
      <PasswordField
        label={t('landing.login.password')}
        error={errors.password}
        autoComplete="current-password"
        {...register('password', requiredRules)}
      />

      <button
        type="button"
        className={`${styles.link} ${styles.forgot}`}
        onClick={() => onForgotPassword(getValues('email'))}
      >
        {t('landing.login.forgot')}
      </button>
    </AuthForm>
  );
};
