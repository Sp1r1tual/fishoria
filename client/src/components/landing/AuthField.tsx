import { useId, type ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import type { FieldError } from 'react-hook-form';

import styles from './AuthForm.module.css';

export interface AuthFieldProps extends ComponentProps<'input'> {
  label: string;
  error?: FieldError;
  /** The limits that the text of an error names. */
  length?: { min: number; max: number };
  /** Shown while there is no error. */
  hint?: string;
}

/** A labelled text field with its error. `children` go into the field. */
export const AuthField = ({
  label,
  error,
  length,
  hint,
  children,
  ...inputProps
}: AuthFieldProps) => {
  const { t } = useTranslation();
  const id = useId();
  const noteId = `${id}-note`;

  const count = error?.type === 'minLength' ? length?.min : length?.max;

  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>

      <div className={styles.inputBox}>
        <input
          id={id}
          className={styles.input}
          aria-invalid={!!error}
          aria-describedby={error || hint ? noteId : undefined}
          {...inputProps}
        />
        {children}
      </div>

      {error ? (
        <p key="error" id={noteId} className={styles.fieldError} role="alert">
          {t(`validation.${error.type}`, { count })}
        </p>
      ) : (
        hint && (
          <p key="hint" id={noteId} className={styles.hint}>
            {hint}
          </p>
        )
      )}
    </div>
  );
};
