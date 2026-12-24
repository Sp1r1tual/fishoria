import type { ReactNode } from 'react';

import styles from './AuthForm.module.css';

interface AuthNoticeProps {
  type: 'error' | 'success';
  children: ReactNode;
}

/** The answer of the server, above the fields. */
export const AuthNotice = ({ type, children }: AuthNoticeProps) => (
  <p
    className={`${styles.notice} ${styles[type]}`}
    role={type === 'error' ? 'alert' : 'status'}
  >
    {children}
  </p>
);
