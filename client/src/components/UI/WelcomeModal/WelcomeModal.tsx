import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useDialog } from '@/hooks/ui/useDialog';

import { FEATURES } from '@/components/landing/Features.config';
import { WoodyButton } from '@/components/UI/buttons/WoodyButton/WoodyButton';

import styles from './WelcomeModal.module.css';

const WELCOME_KEY = 'fishoria_welcome_shown';

interface IWelcomeModalProps {
  onClose?: () => void;
}

/** The first window a new player sees. */
export const WelcomeModal = ({ onClose }: IWelcomeModalProps) => {
  const { t } = useTranslation();
  const [isVisible, setIsVisible] = useState(
    () => !localStorage.getItem(WELCOME_KEY),
  );

  const handleClose = () => {
    localStorage.setItem(WELCOME_KEY, 'true');
    setIsVisible(false);
    onClose?.();
  };

  const dialogRef = useDialog<HTMLDivElement>(isVisible, handleClose);
  const titleId = useId();

  if (!isVisible) return null;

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
        <header className={styles.header}>
          <h2 id={titleId} className={styles.title}>
            {t('welcome.title')}
          </h2>
          <p className={styles.subtitle}>{t('welcome.subtitle')}</p>
        </header>

        <ul className={styles.topics}>
          {FEATURES.map(({ id, icon }) => (
            <li key={id} className={styles.topic}>
              <img src={icon} alt="" className={styles.icon} />
              <div>
                <h3 className={styles.topicTitle}>
                  {t(`welcome.${id}_title`)}
                </h3>
                <p className={styles.topicText}>{t(`welcome.${id}_desc`)}</p>
              </div>
            </li>
          ))}
        </ul>

        <WoodyButton
          variant="green"
          onClick={handleClose}
          className={styles.start}
          label={t('welcome.start_btn')}
          isShining
        />
      </div>
    </div>
  );
};
