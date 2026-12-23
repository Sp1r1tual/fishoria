import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { WoodyButton } from '../UI/buttons/WoodyButton/WoodyButton';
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
    <section className={styles['settings__section']}>
      <h3 className={styles['settings__section-title']}>
        {t('settings.notifications')}
      </h3>

      {support === 'supported' && (
        <div className={styles['settings__field']}>
          <SettingToggle
            id="bite-notifications"
            label={t('settings.biteNotifications')}
            isChecked={isOn}
            onChange={handleChange}
          />
          <p className={styles['settings__hint']}>
            {t('settings.biteNotificationsHint')}
          </p>
          {isIOS && (
            <p className={styles['settings__hint']}>
              {t('settings.biteNotificationsIosLimit')}
            </p>
          )}
          {isOn && (
            <>
              <div className={styles['settings__button-row']}>
                <WoodyButton
                  variant="brown"
                  size="md"
                  label={t('settings.biteNotificationsTest')}
                  onClick={handleTest}
                />
              </div>
              <p className={styles['settings__hint']}>
                {t(
                  testFailed
                    ? 'settings.biteNotificationsTestFailed'
                    : 'settings.biteNotificationsTestHint',
                )}
              </p>
            </>
          )}
        </div>
      )}

      {note && <div className={styles['settings__audio-note']}>{note}</div>}
    </section>
  );
}
