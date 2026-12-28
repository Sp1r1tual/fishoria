import type { ReactNode } from 'react';

import { Footer } from '@/components/Footer/Footer';
import { DeepWater } from '@/components/landing/DeepWater';
import { LanguageSwitch } from '@/components/landing/LanguageSwitch';
import { ScrollToTop } from '@/components/UI/ScrollToTop/ScrollToTop';

import styles from './LandingLayout.module.css';

interface ILandingLayoutProps {
  children: ReactNode;
  hasTopBar?: boolean;
  header?: ReactNode;
  backdrop?: ReactNode;
}

export const LandingLayout = ({
  children,
  hasTopBar = true,
  header,
  backdrop,
}: ILandingLayoutProps) => (
  <div className={`${styles.container} ${backdrop ? styles.withBackdrop : ''}`}>
    <DeepWater />
    {backdrop}
    {header}

    <div
      className={`${styles.content} ${
        hasTopBar && !header ? styles.withTopBar : ''
      }`}
    >
      {hasTopBar && !header && (
        <div className={styles.topBar}>
          <LanguageSwitch />
        </div>
      )}
      {children}
    </div>

    <Footer />
    <ScrollToTop />
  </div>
);
