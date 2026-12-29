import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';

import type { ILoginData, ILoginResponse } from '@/common/types';

import { useLoginMutation } from '@/queries/auth.queries';
import { isAuthError } from '@/common/utils/auth-error.util';
import { emailRules, requiredRules } from '@/common/utils/auth-rules.util';

import { AuthForm } from './AuthForm';
import { AuthNotice } from './AuthNotice';
import { EmailField } from './EmailField';
import { GoogleButton } from './GoogleButton';
import { PasswordField } from './PasswordField';
import { RequestError } from './RequestError';
import { ResendActivation } from './ResendActivation';

import styles from './AuthForm.module.css';

export type LinkResultType = 'activated' | 'activationError';

interface LoginFormProps {
  email: string;
  linkResult: LinkResultType | null;
  onBack: () => void;
  onForgotPassword: (email: string) => void;
  onRegister: () => void;
  onSuccess: (data: ILoginResponse) => void;
}

export const LoginForm = ({
  email,
  linkResult,
  onBack,
  onForgotPassword,
  onRegister,
  onSuccess,
}: LoginFormProps) => {
  const { t } = useTranslation();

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
      {isIdle && linkResult === 'activated' && (
        <AuthNotice type="success">{t('landing.auth.activated')}</AuthNotice>
      )}
      {isIdle && linkResult === 'activationError' && (
        <AuthNotice type="error">
          {t('landing.auth.errors.invalidActivationLink')}
        </AuthNotice>
      )}

      <RequestError error={error} />
      {isAuthError(error, 'googleAccount') && <GoogleButton />}
      {isAuthError(error, 'emailNotActivated') && variables && (
        <ResendActivation email={variables.email} />
      )}

      <EmailField field={register('email', emailRules)} error={errors.email} />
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
