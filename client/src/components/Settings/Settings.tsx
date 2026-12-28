import { useTranslation } from 'react-i18next';

import { useGoBack } from '@/hooks/ui/useGoBack';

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
  const goBack = useGoBack();
  const { t } = useTranslation();

  return (
    <ScreenContainer
      title={t('settings.title')}
      titleIcon={settingsIcon}
      onBack={goBack}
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
