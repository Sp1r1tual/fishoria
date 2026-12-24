import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { BrandingHeader } from './BrandingHeader';

import authStyles from './AuthForm.module.css';
import styles from './AuthFormCenter.module.css';

/** A form with a page of its own: the name of the game and a card. */
export const AuthFormCenter = ({ children }: { children: ReactNode }) => (
  <main className={styles.center}>
    <Link to="/" className={styles.home}>
      <BrandingHeader isCompact />
    </Link>
    <div className={authStyles.card}>{children}</div>
  </main>
);
