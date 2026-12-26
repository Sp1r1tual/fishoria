import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { WoodyButton } from '../UI/buttons/WoodyButton/WoodyButton';
import { SectionHeader } from '../UI/SectionHeader/SectionHeader';
import { SettingToggle } from './SettingToggle';

import { useAppDispatch, useAppSelector } from '@/hooks/core/useAppStore';
import { updateSettings } from '@/store/slices/settingsSlice';

import { isIOS } from '@/common/utils/device.util';
import {
  enableBiteNotifications,
  getBiteNotificationSupport,
  getNotificationPermission,
  showTestNotification,
} from '@/common/notifications/bite-notification';

import styles from './Settings.module.css';

export function NotificationsSection() {
  const dispatch = useAppDispatch();
  const { t } = useTranslation();

  const biteNotifications = useAppSelector(
    (s) => s.settings.biteNotifications === true,
  );
  const [isBlocked, setIsBlocked] = useState(false);
  const [testFailed, setTestFailed] = useState(false);

  const support = getBiteNotificationSupport();
  const isOn = biteNotifications && getNotificationPermission() === 'granted';

  const handleChange = async (checked: boolean) => {
    if (!checked) {
      dispatch(updateSettings({ biteNotifications: false }));
      return;
    }
    const granted = await enableBiteNotifications();
    setIsBlocked(!granted);
    dispatch(updateSettings({ biteNotifications: granted }));
  };

  const handleTest = async () => {
    const shown = await showTestNotification(
      t('notifications.bite.title'),
      t('settings.biteNotificationsTestBody'),
    );
    setTestFailed(!shown);
  };

  let note: string | null = null;
  if (support === 'ios-browser') note = t('settings.biteNotificationsIos');
  else if (support === 'unsupported') {
    note = t('settings.biteNotificationsUnsupported');
  } else if (isBlocked || getNotificationPermission() === 'denied') {
    note = t('settings.biteNotificationsBlocked');
  }

  return (
    <section className={`panel ${styles.section}`}>
      <SectionHeader title={t('settings.notifications')} />

      {support === 'supported' && (
        <>
          <SettingToggle
            id="bite-notifications"
            label={t('settings.biteNotifications')}
            isChecked={isOn}
            onChange={handleChange}
          />
          <p className={styles.hint}>{t('settings.biteNotificationsHint')}</p>
          {isIOS && (
            <p className={styles.hint}>
              {t('settings.biteNotificationsIosLimit')}
            </p>
          )}
          {isOn && (
            <>
              <WoodyButton
                variant="brown"
                className={styles.test}
                label={t('settings.biteNotificationsTest')}
                onClick={handleTest}
              />
              <p className={styles.hint}>
                {t(
                  testFailed
                    ? 'settings.biteNotificationsTestFailed'
                    : 'settings.biteNotificationsTestHint',
                )}
              </p>
            </>
          )}
        </>
      )}

      {note && <div className={styles.note}>{note}</div>}
    </section>
  );
}
