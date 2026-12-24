import { useState } from 'react';
import { useLocation, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';

import type { AuthModeType } from '@/common/types';

import { useResetScrollOnMount } from '@/hooks/ui/useResetScrollOnMount';

import { LandingLayout } from '@/layouts/LandingLayout';
import { ScrollToTop } from '@/components/UI/ScrollToTop/ScrollToTop';

import { AuthBox } from './AuthBox';
import { BottomInfo } from './BottomInfo';
import { BrandingHeader } from './BrandingHeader';
import { CompanyBranding } from './CompanyBranding';
import { Features } from './Features';
import { LandingSection } from './LandingSection';
import { Masonry } from './Masonry';
import { ScrollHint } from './ScrollHint';

import styles from './Landing.module.css';

export const Landing = () => {
  const { t } = useTranslation();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const [authMode, setAuthMode] = useState<AuthModeType>(() => {
    // The link from the activation letter leads to the sign-in form.
    if (searchParams.has('activated') || searchParams.has('activationError')) {
      return 'login';
    }
    // The page of the new password asks for a certain form.
    const state = location.state as { authMode?: AuthModeType } | null;
    return state?.authMode ?? 'selection';
  });
  const isFormOpen = authMode !== 'selection';

  useResetScrollOnMount();

  return (
    <LandingLayout>
      <main className={styles.page}>
        <section
          className={styles.hero}
          aria-label={t('landing.hero.ariaLabel')}
        >
          <div className={styles.intro}>
            <BrandingHeader isCompact={isFormOpen} />
            <AuthBox mode={authMode} onModeChange={setAuthMode} />
            {!isFormOpen && (
              <div className={styles.scrollHint}>
                <ScrollHint />
              </div>
            )}
          </div>

          <Masonry />
        </section>

        <LandingSection title={t('landing.features.title')}>
          <Features />
        </LandingSection>

        <LandingSection title={t('bottomInfo.title')}>
          <BottomInfo />
        </LandingSection>

        <CompanyBranding />
      </main>

      <ScrollToTop />
    </LandingLayout>
  );
};
