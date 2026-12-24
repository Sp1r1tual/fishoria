import type { ReactNode } from 'react';

import { Footer } from '@/components/Footer/Footer';
import { DeepWater } from '@/components/landing/DeepWater';
import { LanguageSwitch } from '@/components/landing/LanguageSwitch';

import styles from './LandingLayout.module.css';

interface ILandingLayoutProps {
  children: ReactNode;
  /** The language switch above the content. */
  hasTopBar?: boolean;
}

/** The pages open to guests: the landing, the new password, the documents. */
export const LandingLayout = ({
  children,
  hasTopBar = true,
}: ILandingLayoutProps) => (
  <div className={styles.container}>
    <DeepWater />

    <div className={`${styles.content} ${hasTopBar ? styles.withTopBar : ''}`}>
      {hasTopBar && (
        <div className={styles.topBar}>
          <LanguageSwitch />
        </div>
      )}
      {children}
    </div>

    <Footer />
  </div>
);
