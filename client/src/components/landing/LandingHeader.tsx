import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { DefaultButton } from '@/components/UI/buttons/DefaultButton/DefaultButton';

import { LanguageSwitch } from './LanguageSwitch';

import styles from './LandingHeader.module.css';

const SECTIONS = ['features', 'waters', 'about'] as const;

type PlaceType = 'top' | 'hero' | 'below';

const getPlace = (): PlaceType => {
  if (window.scrollY > window.innerHeight * 0.75) return 'below';
  return window.scrollY > 24 ? 'hero' : 'top';
};

interface LandingHeaderProps {
  onPlay: () => void;
}

export const LandingHeader = ({ onPlay }: LandingHeaderProps) => {
  const { t } = useTranslation();
  const [place, setPlace] = useState<PlaceType>('top');

  useEffect(() => {
    const update = () => setPlace(getPlace());
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);

  return (
    <header
      className={`${styles.header} ${place === 'top' ? '' : styles.solid}`}
      data-place={place}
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
          {/* On the first screen the sign-in card is in sight already. */}
          {place === 'below' && (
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
