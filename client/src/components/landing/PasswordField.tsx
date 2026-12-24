import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { EyeIconClosed, EyeIconOpen } from '@/components/UI/icons/EyeIcons';

import { AuthField, type AuthFieldProps } from './AuthField';

import styles from './AuthForm.module.css';

/** A password with a button that shows it. */
export const PasswordField = (
  props: Omit<AuthFieldProps, 'type' | 'children'>,
) => {
  const { t } = useTranslation();
  const [isShown, setIsShown] = useState(false);

  return (
    <AuthField
      placeholder="••••••••"
      autoCapitalize="none"
      spellCheck={false}
      {...props}
      type={isShown ? 'text' : 'password'}
    >
      <button
        type="button"
        className={styles.eye}
        onClick={() => setIsShown((shown) => !shown)}
        aria-label={t(
          isShown ? 'landing.auth.hidePassword' : 'landing.auth.showPassword',
        )}
      >
        {isShown ? <EyeIconClosed /> : <EyeIconOpen />}
      </button>
    </AuthField>
  );
};
