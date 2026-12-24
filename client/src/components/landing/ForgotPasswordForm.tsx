import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';

import { useForgotPasswordMutation } from '@/queries/auth.queries';
import { getAuthErrorText } from '@/common/utils/auth-error.util';
import { emailRules } from '@/common/utils/auth-rules.util';

import { AuthField } from './AuthField';
import { AuthForm } from './AuthForm';
import { AuthNotice } from './AuthNotice';

import styles from './AuthForm.module.css';

interface ForgotPasswordFormProps {
  /** The address typed in the sign-in form. */
  email: string;
  onBack: () => void;
  onSuccess: (email: string) => void;
}

export const ForgotPasswordForm = ({
  email,
  onBack,
  onSuccess,
}: ForgotPasswordFormProps) => {
  const { t, i18n } = useTranslation();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ defaultValues: { email } });

  const { mutate, isPending, error } = useForgotPasswordMutation(onSuccess);

  return (
    <AuthForm
      title={t('landing.forgotPassword.title')}
      submitText={t('landing.forgotPassword.submit')}
      isPending={isPending}
      onSubmit={handleSubmit((data) =>
        mutate({ email: data.email, language: i18n.language }),
      )}
      onBack={onBack}
    >
      <p className={styles.text}>{t('landing.forgotPassword.subtitle')}</p>

      {error && (
        <AuthNotice type="error">{getAuthErrorText(t, error)}</AuthNotice>
      )}

      <AuthField
        label={t('landing.login.email')}
        error={errors.email}
        type="email"
        autoComplete="username"
        placeholder="mail@example.com"
        {...register('email', emailRules)}
      />
    </AuthForm>
  );
};
