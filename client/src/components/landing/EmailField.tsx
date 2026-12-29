import { useTranslation } from 'react-i18next';
import type { FieldError, UseFormRegisterReturn } from 'react-hook-form';

import { AuthField } from './AuthField';

interface IEmailFieldProps {
  field: UseFormRegisterReturn;
  error?: FieldError;
}

export const EmailField = ({ field, error }: IEmailFieldProps) => {
  const { t } = useTranslation();

  return (
    <AuthField
      label={t('landing.login.email')}
      error={error}
      type="email"
      autoComplete="username"
      placeholder="mail@example.com"
      {...field}
    />
  );
};
