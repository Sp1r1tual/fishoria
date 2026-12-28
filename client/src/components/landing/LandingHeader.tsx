import { useTranslation } from 'react-i18next';

import { DefaultButton } from '@/components/UI/buttons/DefaultButton/DefaultButton';

import { useScrolled } from '@/hooks/ui/useScrolled';

import { LanguageSwitch } from './LanguageSwitch';

import styles from './LandingHeader.module.css';

const SECTIONS = ['features', 'waters', 'about'] as const;

interface LandingHeaderProps {
  onPlay: () => void;
}

export const LandingHeader = ({ onPlay }: LandingHeaderProps) => {
  const { t } = useTranslation();
  const isSolid = useScrolled(24);
  const isBelowHero = useScrolled(window.innerHeight * 0.75);

  return (
    <header
      className={`${styles.header} ${isSolid ? styles.solid : ''} ${
        isBelowHero ? styles.below : ''
      }`}
    >
      <div className={styles.bar}>
        <a href="#top" className={styles.brand}>
          Fishoria
        </a>

        <nav className={styles.nav} aria-label={t('landing.nav.ariaLabel')}>
          {SECTIONS.map((id) => (
            <a key={id} href={`#${id}`}>
              {t(`landing.nav.${id}`)}
            </a>
          ))}
        </nav>

        <div className={styles.actions}>
          {isBelowHero && (
            <DefaultButton
              size="sm"
              playSound={false}
              className="fade-in"
              onClick={onPlay}
            >
              {t('landing.nav.play')}
            </DefaultButton>
          )}
          <LanguageSwitch />
        </div>
      </div>
    </header>
  );
};
