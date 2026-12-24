import { useTranslation } from 'react-i18next';

import styles from './BrandingHeader.module.css';

interface BrandingHeaderProps {
  /** Only the name: next to a form, which needs the room. */
  isCompact?: boolean;
}

export const BrandingHeader = ({ isCompact = false }: BrandingHeaderProps) => {
  const { t } = useTranslation();

  return (
    <header className={`${styles.branding} ${isCompact ? styles.compact : ''}`}>
      <h1 className={styles.title}>
        <span className={styles.name}>Fishoria</span>{' '}
        <span className={styles.tagline}>{t('landing.hero.tagline')}</span>
      </h1>
      {!isCompact && (
        <p className={styles.subtitle}>{t('landing.hero.subtitle')}</p>
      )}
    </header>
  );
};
