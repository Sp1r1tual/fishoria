import { useTranslation } from 'react-i18next';
import type { FieldError, UseFormRegisterReturn } from 'react-hook-form';

import { PASSWORD_LENGTH } from '@/common/utils/auth-rules.util';

import { PasswordField } from './PasswordField';

interface INewPasswordFieldsProps {
  password: UseFormRegisterReturn;
  confirmation: UseFormRegisterReturn;
  errors: { password?: FieldError; confirmPassword?: FieldError };
}

export const NewPasswordFields = ({
  password,
  confirmation,
  errors,
}: INewPasswordFieldsProps) => {
  const { t } = useTranslation();

  return (
    <>
      <PasswordField
        isHalf
        label={t('landing.login.password')}
        error={errors.password}
        length={PASSWORD_LENGTH}
        hint={t('landing.register.passwordHint', {
          count: PASSWORD_LENGTH.min,
        })}
        autoComplete="new-password"
        {...password}
      />
      <PasswordField
        isHalf
        label={t('landing.register.confirmPassword')}
        error={errors.confirmPassword}
        autoComplete="new-password"
        {...confirmation}
      />
    </>
  );
};
