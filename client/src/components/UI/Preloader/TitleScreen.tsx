import { useTranslation } from 'react-i18next';

import { Fireflies } from '@/components/Effects/Fireflies/Fireflies';

import { WoodyButton } from '../buttons/WoodyButton/WoodyButton';
import { Spinner } from '../Spinner/Spinner';

import styles from './TitleScreen.module.css';

interface ITitleScreenProps {
  /** The button is pressed: the game is about to open. */
  isEntering: boolean;
  onStart: () => void;
}

/** What the loader turns into: the name in the sky, the way in on the water. */
export function TitleScreen({ isEntering, onStart }: ITitleScreenProps) {
  const { t } = useTranslation();

  return (
    <div className={styles.screen}>
      <Fireflies count={25} spawnRangeY={[45, 90]} />

      <h1 className={styles.title}>
        <span className={styles.name}>Fishoria</span>{' '}
        <span className={styles.tagline}>{t('landing.hero.tagline')}</span>
      </h1>

      <div className={styles.action}>
        {isEntering ? (
          <div className={styles.entering}>
            <Spinner size="md" />
          </div>
        ) : (
          <WoodyButton
            variant="green"
            size="lg"
            isShining
            className={styles.start}
            onClick={onStart}
            label={t('preloader.clickToStart')}
          />
        )}
      </div>

      <p className={styles.author}>by Atmosphoria Software</p>
    </div>
  );
}
