import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { BrandingHeader } from './BrandingHeader';

import authStyles from './AuthForm.module.css';
import styles from './AuthFormCenter.module.css';

export const AuthFormCenter = ({ children }: { children: ReactNode }) => (
  <main className={styles.center}>
    <Link to="/" className={styles.home}>
      <BrandingHeader isCompact />
    </Link>
    <div className={authStyles.card}>{children}</div>
  </main>
);
