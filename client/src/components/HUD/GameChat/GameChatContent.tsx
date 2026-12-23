import { useTranslation } from 'react-i18next';

import { useGameChat } from '@/hooks/game/useGameChat';

import { Collapse } from '@/components/UI/Collapse/Collapse';
import { ProfileModal } from '@/components/UI/modals/ProfileModal/ProfileModal';
import { ChatTabs } from './ChatTabs';
import { ChatMessage } from './ChatMessage';
import { ChatInput } from './ChatInput';

import { useAppSelector } from '@/hooks/core/useAppStore';

import styles from './GameChat.module.css';

interface IGameChatContentProps {
  isNight: boolean;
  initialReadPointers: Record<string, string | null>;
}

export function GameChatContent({
  isNight,
  initialReadPointers,
}: IGameChatContentProps) {
  const { t } = useTranslation();

  const {
    state,
    filteredMessages,
    unreadCounts,
    onlineCount,
    connectionStatus,
    firstUnreadIdx,
    selectedPlayer,
    isProfileOpen,
    profileError,
    handleOpenProfile,
    setIsProfileOpen,
    scrollRef,
    handleScroll,
    handleSendMessage,
    setTab,
    toggleMinimized,
    deleteMessage,
  } = useGameChat(initialReadPointers);

  const currentUser = useAppSelector((s) => s.auth.user);

  return (
    <div
      className={`${styles.chat} ${isNight ? styles['chat--night'] : ''} ${
        state.isMinimized ? styles['chat--minimized'] : ''
      }`}
    >
      <ChatTabs
        activeTab={state.activeTab}
        isMinimized={state.isMinimized}
        unreadCounts={unreadCounts}
        connectionStatus={connectionStatus}
        onlineCount={onlineCount}
        onSetTab={setTab}
        onToggleMinimized={toggleMinimized}
      />

      <Collapse isOpen={!state.isMinimized} className={styles.chat__body}>
        <div
          className={styles.chat__messages}
          ref={scrollRef}
          onScroll={handleScroll}
        >
          {filteredMessages.length === 0 ? (
            <div className={styles.chat__empty}>
              {state.activeTab === 'events'
                ? t('hud.chat.no_events')
                : t('hud.chat.no_messages')}
            </div>
          ) : (
            filteredMessages.map((msg, idx) => (
              <div key={msg.id}>
                {idx === firstUnreadIdx && firstUnreadIdx !== -1 && (
                  <div className={styles.chat__unread_line}>
                    <span>
                      {state.activeTab === 'events'
                        ? t('hud.chat.unread_events')
                        : t('hud.chat.unread_messages')}
                    </span>
                  </div>
                )}
                <ChatMessage
                  msg={msg}
                  onOpenProfile={handleOpenProfile}
                  onDelete={deleteMessage}
                  currentUserId={currentUser?.id}
                />
              </div>
            ))
          )}
        </div>
        <ChatInput onSendMessage={handleSendMessage} />
      </Collapse>

      <ProfileModal
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
        player={selectedPlayer}
        isError={profileError}
      />
    </div>
  );
}
