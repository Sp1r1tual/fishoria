import { useTranslation } from 'react-i18next';

import type { ConnectionStatusType, ChatTabType } from '@/common/types';

import { OnlineDot } from '@/components/UI/OnlineDot/OnlineDot';

import styles from './GameChat.module.css';

interface ChatTabsProps {
  activeTab: ChatTabType;
  isMinimized: boolean;
  unreadCounts: { system: number; chat: number };
  connectionStatus: string;
  onlineCount: number;
  onSetTab: (tab: ChatTabType) => void;
  onToggleMinimized: () => void;
}

export const ChatTabs = ({
  activeTab,
  isMinimized,
  unreadCounts,
  connectionStatus,
  onlineCount,
  onSetTab,
  onToggleMinimized,
}: ChatTabsProps) => {
  const { t } = useTranslation();

  const tabs: {
    id: ChatTabType;
    label: string;
    short: string;
    badge: number;
  }[] = [
    {
      id: 'events',
      label: t('hud.chat.tabs.events'),
      short: t('hud.chat.tabs.eventsShort'),
      badge: unreadCounts.system,
    },
    {
      id: 'messages',
      label: t('hud.chat.tabs.messages'),
      short: t('hud.chat.tabs.messagesShort'),
      badge: unreadCounts.chat,
    },
  ];

  const minimizeLabel = isMinimized
    ? t('hud.chat.actions.expand')
    : t('hud.chat.actions.minimize');

  return (
    <div className={styles.chat__tabs}>
      <div className={styles.chat__tabs_group}>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            aria-label={tab.label}
            aria-pressed={!isMinimized && activeTab === tab.id}
            className={`${styles.chat__tab} ${
              !isMinimized && activeTab === tab.id
                ? styles['chat__tab--active']
                : ''
            }`}
            onClick={() => onSetTab(tab.id)}
          >
            <span className={styles['chat__tab-text--full']}>{tab.label}</span>
            <span className={styles['chat__tab-text--short']}>{tab.short}</span>
            {tab.badge > 0 && (
              <span className={styles.chat__badge}>
                {tab.badge > 99 ? '99+' : tab.badge}
              </span>
            )}
          </button>
        ))}
        <div
          className={styles.chat__tab_indicator}
          style={{
            transform: `translateX(${activeTab === 'events' ? '0%' : '100%'})`,
            opacity: isMinimized ? 0 : 1,
          }}
        />
      </div>
      <div className={styles.chat__online_indicator} title={t('hud.online')}>
        {connectionStatus === 'online' && (
          <span className={styles.chat__online_count}>{onlineCount}</span>
        )}
        <OnlineDot
          status={connectionStatus as ConnectionStatusType}
          size="sm"
        />
      </div>
      <button
        type="button"
        className={styles.chat__minimize}
        onClick={onToggleMinimized}
        aria-expanded={!isMinimized}
        aria-label={minimizeLabel}
        title={minimizeLabel}
      >
        {isMinimized ? '+' : '−'}
      </button>
    </div>
  );
};
