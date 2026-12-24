import { useTranslation } from 'react-i18next';

import { useScrollReveal } from '@/hooks/ui/useScrollReveal';

import companyLogo from '@/assets/landing/company_logo.webp';

import styles from './CompanyBranding.module.css';

export const CompanyBranding = () => {
  const { t } = useTranslation();
  const { elementRef, isVisible } = useScrollReveal({ threshold: 0.3 });

  return (
    <aside
      ref={elementRef}
      className={`${styles.company} ${isVisible ? styles.visible : ''}`}
      aria-label={t('landing.branding.ariaLabel')}
    >
      <p className={styles.developedBy}>{t('landing.branding.developedBy')}</p>
      {/* The name in the picture is dark blue, unreadable here: only the
          emblem is shown, the name is a text. */}
      <span className={styles.emblem}>
        <img src={companyLogo} alt="" loading="lazy" />
      </span>
      <p className={styles.name}>
        Atmosphoria <span className={styles.kind}>Software</span>
      </p>
    </aside>
  );
};
