import { useState } from 'react';
import { useLocation, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';

import type { AuthModeType } from '@/common/types';

import { useHashScroll } from '@/hooks/ui/useHashScroll';
import { useMediaQuery } from '@/hooks/ui/useMediaQuery';

import { LandingLayout } from '@/layouts/LandingLayout';

import { AuthBox } from './AuthBox';
import { BottomInfo } from './BottomInfo';
import { BrandingHeader } from './BrandingHeader';
import { Features } from './Features';
import { HeroFacts } from './HeroFacts';
import { LakeBottom } from './LakeBottom';
import { LandingHeader } from './LandingHeader';
import { LandingSection } from './LandingSection';
import { LastCast } from './LastCast';
import { ScrollHint } from './ScrollHint';
import { Shore } from './Shore';
import { StudioLogo } from './StudioLogo';
import { Waters } from './Waters';

import styles from './Landing.module.css';

export const Landing = () => {
  const { t } = useTranslation();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const [authMode, setAuthMode] = useState<AuthModeType>(() => {
    if (searchParams.has('activated') || searchParams.has('activationError')) {
      return 'login';
    }
    const state = location.state as { authMode?: AuthModeType } | null;
    return state?.authMode ?? 'selection';
  });
  // In one column the form needs the place of the introduction.
  const isOneColumn = useMediaQuery('(max-width: 960px)');
  const isFormOnly = isOneColumn && authMode !== 'selection';

  useHashScroll();

  const handlePlay = () => {
    if (authMode === 'selection') setAuthMode('register');
    window.scrollTo({ top: 0 });
  };

  const handleRegister = () => {
    setAuthMode('register');
    window.scrollTo({ top: 0 });
  };

  return (
    <LandingLayout
      header={<LandingHeader onPlay={handlePlay} />}
      backdrop={
        <>
          <Shore />
          <LakeBottom />
        </>
      }
    >
      <main className={styles.page}>
        <ScrollHint />
        <section
          id="top"
          className={styles.hero}
          aria-label={t('landing.hero.ariaLabel')}
        >
          <BrandingHeader isCompact={isFormOnly} />
          <AuthBox mode={authMode} onModeChange={setAuthMode} />
          {!isFormOnly && <HeroFacts />}
        </section>

        <LandingSection
          id="features"
          title={t('landing.features.title')}
          lead={t('landing.features.lead')}
        >
          <Features />
        </LandingSection>

        <LandingSection
          id="waters"
          title={t('landing.waters.title')}
          lead={t('landing.waters.lead')}
          isScreen
        >
          <Waters />
        </LandingSection>

        <LandingSection id="about" title={t('bottomInfo.title')}>
          <BottomInfo />
        </LandingSection>

        <div className={styles.end}>
          <LastCast onRegister={handleRegister} />
          <StudioLogo />
        </div>
      </main>
    </LandingLayout>
  );
};
