import { useCallback } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';

import { ScreenContainer } from '../UI/ScreenContainer/ScreenContainer';
import { LocalizationSection } from './LocalizationSection';
import { AudioSection } from './AudioSection';
import { NewsletterSection } from './NewsletterSection';
import { NotificationsSection } from './NotificationsSection';
import { AccountSection } from './AccountSection';
import { DangerZoneSection } from './DangerZoneSection';
import { NetworkSection } from './NetworkSection';

import settingsIcon from '@/assets/ui/settings.webp';

import styles from './Settings.module.css';

export function Settings() {
  const navigate = useNavigate();
  const { t } = useTranslation();

  const handleBackClick = useCallback(() => {
    navigate('/');
  }, [navigate]);

  return (
    <ScreenContainer
      title={t('settings.title')}
      titleIcon={settingsIcon}
      onBack={handleBackClick}
      width="lg"
    >
      <div className={styles.columns}>
        <div className={styles.column}>
          <AudioSection />
          <NotificationsSection />
          <NewsletterSection />
        </div>
        <div className={styles.column}>
          <NetworkSection />
          <LocalizationSection />
          <AccountSection />
          <DangerZoneSection />
        </div>
      </div>
    </ScreenContainer>
  );
}
