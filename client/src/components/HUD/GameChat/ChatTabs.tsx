import { useTranslation } from 'react-i18next';

import type { ChatTabType, ConnectionStatusType } from '@/common/types';

import { LineIcon } from '@/components/UI/icons/LineIcon';
import { OnlineDot } from '@/components/UI/OnlineDot/OnlineDot';

import styles from './GameChat.module.css';

const TABS: ChatTabType[] = ['events', 'messages', 'friends'];

interface IChatTabsProps {
  tab: ChatTabType;
  isOpen: boolean;
  isPanel: boolean;
  unread: Record<ChatTabType, number>;
  status: ConnectionStatusType;
  onlineCount: number;
  onOpen: (tab: ChatTabType) => void;
  onToggle: () => void;
}

export function ChatTabs({
  tab,
  isOpen,
  isPanel,
  unread,
  status,
  onlineCount,
  onOpen,
  onToggle,
}: IChatTabsProps) {
  const { t } = useTranslation();
  const expandLabel = isOpen
    ? 'hud.chat.actions.minimize'
    : 'hud.chat.actions.expand';
  const toggleLabel = t(isPanel ? 'nav.close' : expandLabel);

  return (
    <header className={styles.header}>
      {TABS.map((id) => (
        <button
          key={id}
          type="button"
          className={styles.tab}
          aria-pressed={isOpen && tab === id}
          onClick={() => onOpen(id)}
        >
          {t(`hud.chat.tabs.${id}`)}
          {unread[id] > 0 && (
            <span className={styles.badge}>
              {unread[id] > 99 ? '99+' : unread[id]}
            </span>
          )}
        </button>
      ))}
      <span className={styles.online} title={t('hud.online')}>
        <OnlineDot status={status} size="sm" />
        {status === 'online' && onlineCount}
      </span>
      <button
        type="button"
        className={styles.toggle}
        onClick={onToggle}
        aria-expanded={isPanel ? undefined : isOpen}
        aria-label={toggleLabel}
        title={toggleLabel}
      >
        <LineIcon size={16} strokeWidth={2.5}>
          <path d={isPanel ? 'M6 6l12 12M18 6 6 18' : 'm6 9 6 6 6-6'} />
        </LineIcon>
      </button>
    </header>
  );
}
