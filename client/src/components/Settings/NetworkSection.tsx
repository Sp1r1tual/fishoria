import { useTranslation } from 'react-i18next';

import { useAppDispatch, useAppSelector } from '@/hooks/core/useAppStore';
import { setConnectionStatus } from '@/store/slices/onlineSlice';
import { updateSettings } from '@/store/slices/settingsSlice';

import { CircleButton } from '../UI/buttons/CircleButton/CircleButton';
import { ReloadIcon } from '../UI/icons/ReloadIcon';
import { SectionHeader } from '../UI/SectionHeader/SectionHeader';
import { ServiceStatus } from '../UI/ServiceStatus/ServiceStatus';
import { SettingToggle } from './SettingToggle';

import { retryNow } from '@/services/socket.service';

import styles from './Settings.module.css';

export function NetworkSection() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const onlineMode = useAppSelector((s) => s.settings.onlineMode);
  const connectionStatus = useAppSelector((s) => s.online.connectionStatus);

  const handleToggle = (nextMode: boolean) => {
    dispatch(updateSettings({ onlineMode: nextMode }));
  };

  const getStatusLabel = () => {
    if (!onlineMode) return t('online.status.disabled');
    switch (connectionStatus) {
      case 'online':
        return t('online.status.online');
      case 'connecting':
        return t('online.status.connecting');
      case 'error':
        return t('online.status.error');
      default:
        return t('online.status.offline');
    }
  };

  const statusType = !onlineMode ? 'offline' : connectionStatus;

  const handleReconnect = () => {
    if (retryNow()) dispatch(setConnectionStatus('connecting'));
  };

  const canReconnect = onlineMode && connectionStatus !== 'online';

  return (
    <section className={`panel ${styles.section}`}>
      <SectionHeader title={t('settings.sections.network')}>
        <div className={styles.status}>
          <ServiceStatus status={statusType} label={getStatusLabel()} />
          {canReconnect && (
            <CircleButton
              variant="brown"
              size="md"
              icon={<ReloadIcon />}
              title={t('online.reconnect')}
              onClick={handleReconnect}
            />
          )}
        </div>
      </SectionHeader>

      <SettingToggle
        id="online-mode"
        label={t('lakeSelect.playOnline')}
        isChecked={onlineMode === true}
        onChange={handleToggle}
      />
      <p className={styles.hint}>{t('settings.onlineHint')}</p>
    </section>
  );
}
