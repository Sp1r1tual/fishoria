import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { useAppSelector } from '@/hooks/core/useAppStore';

import styles from './Friends.module.css';

/** Why nobody seems to be in the game. */
export function FriendNetworkNote() {
  const { t } = useTranslation();
  const onlineMode = useAppSelector((s) => s.settings.onlineMode);
  const status = useAppSelector((s) => s.online.connectionStatus);

  if (onlineMode && status === 'online') return null;

  return (
    <p className={`panel ${styles.note}`} role="status">
      {onlineMode ? (
        t('friends.connecting')
      ) : (
        <>
          {t('friends.onlineOff')}{' '}
          <Link to="/settings">{t('friends.turnOn')}</Link>
        </>
      )}
    </p>
  );
}
