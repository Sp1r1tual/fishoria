import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';

import { useForgotPasswordMutation } from '@/queries/auth.queries';
import { emailRules } from '@/common/utils/auth-rules.util';

import { AuthForm } from './AuthForm';
import { EmailField } from './EmailField';
import { RequestError } from './RequestError';

import styles from './AuthForm.module.css';

interface ForgotPasswordFormProps {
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

      <RequestError error={error} />

      <EmailField field={register('email', emailRules)} error={errors.email} />
    </AuthForm>
  );
};
