import { useId, type ReactNode, type SubmitEventHandler } from 'react';
import { useTranslation } from 'react-i18next';

import { DefaultButton } from '@/components/UI/buttons/DefaultButton/DefaultButton';

import styles from './AuthForm.module.css';

interface AuthFormProps {
  title: string;
  submitText: string;
  isPending: boolean;
  onSubmit: SubmitEventHandler<HTMLFormElement>;
  onBack?: () => void;
  /** The fields. */
  children: ReactNode;
  /** What stands under the button. */
  footer?: ReactNode;
}

/** The frame of every sign-in form: title, way back, fields, button. */
export const AuthForm = ({
  title,
  submitText,
  isPending,
  onSubmit,
  onBack,
  children,
  footer,
}: AuthFormProps) => {
  const { t } = useTranslation();
  const titleId = useId();

  return (
    <form
      className={`${styles.form} fade-in`}
      onSubmit={onSubmit}
      noValidate
      aria-labelledby={titleId}
    >
      <div className={styles.head}>
        {onBack && (
          <button
            type="button"
            className={styles.back}
            onClick={onBack}
            aria-label={t('nav.back')}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M19 12H5m7 7-7-7 7-7" />
            </svg>
          </button>
        )}
        <h2 id={titleId} className={styles.title} tabIndex={-1}>
          {title}
        </h2>
      </div>

      <div className={styles.fields}>{children}</div>

      <DefaultButton
        size="lg"
        type="submit"
        className={styles.submit}
        playSound={false}
        disabled={isPending}
      >
        {isPending ? t('common.loading') : submitText}
      </DefaultButton>

      {footer}
    </form>
  );
};
