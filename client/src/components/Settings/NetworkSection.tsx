import { useTranslation } from 'react-i18next';

import { useAppDispatch, useAppSelector } from '@/hooks/core/useAppStore';
import { updateSettings } from '@/store/slices/settingsSlice';
import {
  setSessionOffline,
  selectGlobalConnectionStatus,
} from '@/store/slices/onlineSlice';

import { CircleButton } from '../UI/buttons/CircleButton/CircleButton';
import { ReloadIcon } from '../UI/icons/ReloadIcon';
import { SectionHeader } from '../UI/SectionHeader/SectionHeader';
import { ServiceStatus } from '../UI/ServiceStatus/ServiceStatus';
import { SettingToggle } from './SettingToggle';

import { OnlineService } from '@/services/online.service';
import {
  connectStatus,
  connectChat,
  connectGame,
} from '@/services/socket.service';

import styles from './Settings.module.css';

export function NetworkSection() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const onlineMode = useAppSelector((s) => s.settings.onlineMode);
  const connectionStatus = useAppSelector(selectGlobalConnectionStatus);

  const handleToggle = (nextMode: boolean) => {
    dispatch(updateSettings({ onlineMode: nextMode }));
    if (nextMode) {
      dispatch(setSessionOffline(false));
    }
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
    OnlineService.pingStatus(true);
    dispatch(setSessionOffline(false));

    connectStatus();
    connectChat();
    connectGame();
  };

  const canReconnect =
    onlineMode &&
    (connectionStatus === 'offline' || connectionStatus === 'error');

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
