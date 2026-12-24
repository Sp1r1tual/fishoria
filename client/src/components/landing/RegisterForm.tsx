import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';

import type { IRegisterData } from '@/common/types';

import { useRegisterMutation } from '@/queries/auth.queries';
import { getAuthErrorText } from '@/common/utils/auth-error.util';
import {
  emailRules,
  PASSWORD_LENGTH,
  passwordRules,
  repeatRules,
  USERNAME_LENGTH,
  usernameRules,
} from '@/common/utils/auth-rules.util';

import { AuthField } from './AuthField';
import { AuthForm } from './AuthForm';
import { AuthNotice } from './AuthNotice';
import { LegalNotice } from './LegalNotice';
import { PasswordField } from './PasswordField';

import styles from './AuthForm.module.css';

interface IRegisterFields extends Omit<IRegisterData, 'language'> {
  confirmPassword: string;
}

interface RegisterFormProps {
  onBack: () => void;
  onLogin: () => void;
  onSuccess: (email: string) => void;
}

export const RegisterForm = ({
  onBack,
  onLogin,
  onSuccess,
}: RegisterFormProps) => {
  const { t, i18n } = useTranslation();

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<IRegisterFields>();

  const { mutate, isPending, error } = useRegisterMutation(onSuccess);

  return (
    <AuthForm
      title={t('landing.register.title')}
      submitText={t('landing.auth.register')}
      isPending={isPending}
      onSubmit={handleSubmit(({ username, email, password }) =>
        mutate({ username, email, password, language: i18n.language }),
      )}
      onBack={onBack}
      footer={
        <>
          <p className={styles.switch}>
            {t('landing.auth.haveAccount')}{' '}
            <button type="button" className={styles.link} onClick={onLogin}>
              {t('landing.auth.login')}
            </button>
          </p>
          <LegalNotice />
        </>
      }
    >
      {error && (
        <AuthNotice type="error">{getAuthErrorText(t, error)}</AuthNotice>
      )}

      <AuthField
        label={t('landing.register.username')}
        error={errors.username}
        length={USERNAME_LENGTH}
        autoComplete="nickname"
        autoCapitalize="none"
        spellCheck={false}
        placeholder="Fisher_123"
        {...register('username', usernameRules)}
      />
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
