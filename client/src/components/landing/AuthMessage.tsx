import type { ReactNode } from 'react';

import styles from './AuthForm.module.css';

/** Pictures for the messages, stroked with the colour of the text. */
const ICONS = {
  mail: 'M3 6h18v13H3zM3.5 6.5 12 13l8.5-6.5',
  done: 'M20 6 9.5 17 4 11.5',
  link: 'M9 15l6-6M8 8 6 10a4 4 0 0 0 6 6M16 16l2-2a4 4 0 0 0-6-6',
};

interface AuthMessageProps {
  icon: keyof typeof ICONS;
  title: string;
  children: ReactNode;
}

/** Instead of a form: something is done, or cannot be done. */
export const AuthMessage = ({ icon, title, children }: AuthMessageProps) => (
  <div className={`${styles.form} ${styles.message} fade-in`}>
    <span className={styles.messageIcon} data-icon={icon}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d={ICONS[icon]} />
      </svg>
    </span>
    <h2 className={styles.title} tabIndex={-1}>
      {title}
    </h2>
    {children}
  </div>
);
