import { useId } from 'react';
import { useTranslation } from 'react-i18next';

import { useDialog } from '@/hooks/ui/useDialog';

import { WoodyButton } from '../UI/buttons/WoodyButton/WoodyButton';
import { RudiPortrait } from './RudiPortrait';

import styles from './RudiWelcome.module.css';

interface IRudiWelcomeProps {
  onStart: () => void;
  onSkip: () => void;
}

/** The first thing a newcomer sees: who will teach, and a way to refuse. */
export function RudiWelcome({ onStart, onSkip }: IRudiWelcomeProps) {
  const { t } = useTranslation();
  const dialogRef = useDialog<HTMLDivElement>(true, onStart);
  const titleId = useId();

  return (
    <div className={styles.overlay}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`${styles.window} dialog-in`}
      >
        <div className={styles.cat}>
          <RudiPortrait mood="calm" />
        </div>
        <div className={styles.words}>
          <h2 id={titleId} className={styles.title}>
            {t('rudi.welcome.title')}
          </h2>
          <p className={styles.text}>{t('rudi.welcome.text')}</p>
          <div className={styles.buttons}>
            <WoodyButton
              variant="green"
              label={t('rudi.welcome.start')}
              onClick={onStart}
              isShining
            />
            <WoodyButton
              variant="brown"
              label={t('rudi.welcome.skip')}
              onClick={onSkip}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
