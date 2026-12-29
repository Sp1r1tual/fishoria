import { useTranslation } from 'react-i18next';

import { Collapse } from '@/components/UI/Collapse/Collapse';
import { LineIcon } from '@/components/UI/icons/LineIcon';
import { ProfileModal } from '@/components/UI/modals/ProfileModal/ProfileModal';
import { ChatDrawer } from './ChatDrawer';
import { ChatFriends } from './ChatFriends';
import { ChatInput } from './ChatInput';
import { ChatMessage } from './ChatMessage';
import { ChatTabs } from './ChatTabs';
import { ChatWaking } from './ChatWaking';

import { useAppSelector } from '@/hooks/core/useAppStore';
import { selectIsModerator } from '@/store/slices/authSlice';
import { useGameChat } from '@/hooks/game/useGameChat';
import { useOtherProfile } from '@/hooks/game/useOtherProfile';
import { useMediaQuery } from '@/hooks/ui/useMediaQuery';
import { useFriendsQuery } from '@/queries/friends.queries';

import styles from './GameChat.module.css';

/** The same width as in the styles of the HUD. */
const PHONE = '(max-width: 1000px)';

export function GameChat() {
  const { t } = useTranslation();
  const { listRef, handleScroll, ...chat } = useGameChat();
  const userId = useAppSelector((s) => s.auth.user?.id);
  const isModerator = useAppSelector(selectIsModerator);
  const status = useAppSelector((s) => s.online.connectionStatus);
  const connectingSince = useAppSelector((s) => s.online.connectingSince);
  const onlineCount = useAppSelector((s) => s.online.roomState?.onlineCount);
  const isPhone = useMediaQuery(PHONE);
  const { openProfile, profileModal } = useOtherProfile();
  const { data: friendLists } = useFriendsQuery();

  const isEvents = chat.tab === 'events';
  const newCount = chat.unread[chat.tab];

  const tabs = (
    <ChatTabs
      tab={chat.tab}
      isOpen={chat.isOpen}
      isPanel={isPhone}
      unread={chat.unread}
      status={status}
      onlineCount={onlineCount ?? 0}
      onOpen={chat.open}
      onToggle={chat.toggle}
    />
  );

  const body =
    chat.tab === 'friends' ? (
      <div className={styles.window}>
        <div className={styles.list}>
          <ChatFriends />
        </div>
      </div>
    ) : (
      <>
        <div className={styles.window}>
          <div
            className={styles.list}
            ref={listRef}
            onScroll={handleScroll}
            role="log"
          >
            {connectingSince !== null && <ChatWaking since={connectingSince} />}
            {chat.shown.length === 0 && connectingSince === null && (
              <p className={styles.empty}>
                {t(isEvents ? 'hud.chat.no_events' : 'hud.chat.no_messages')}
              </p>
            )}
            {chat.shown.map((message) => (
              <ChatMessage
                key={message.id}
                message={message}
                isFirstUnread={message.id === chat.firstUnreadId}
                isFriend={friendLists?.friends.some(
                  ({ id }) => id === message.userId,
                )}
                onOpenProfile={openProfile}
                onDelete={
                  isModerator ||
                  (message.type === 'chat' && message.userId === userId)
                    ? chat.deleteMessage
                    : undefined
                }
              />
            ))}
          </div>

          {!chat.isAtEnd && (
            <button
              type="button"
              className={styles.toEnd}
              onClick={chat.goToEnd}
              aria-label={t('hud.chat.actions.toEnd')}
              title={t('hud.chat.actions.toEnd')}
            >
              {newCount > 0 && newCount}
              <LineIcon size={14} strokeWidth={2.5}>
                <path d="M12 5v14M6 13l6 6 6-6" />
              </LineIcon>
            </button>
          )}
        </div>
        <ChatInput isConnected={status === 'online'} onSend={chat.send} />
      </>
    );

  return (
    <>
      {isPhone ? (
        <ChatDrawer
          isOpen={chat.isOpen}
          unreadCount={
            chat.unread.events + chat.unread.messages + chat.unread.friends
          }
          newMessage={chat.newMessage}
          onOpen={chat.openNew}
          onClose={chat.close}
        >
          {tabs}
          {body}
        </ChatDrawer>
      ) : (
        <section
          className={`${styles.chat} ${chat.isOpen ? styles.open : ''}`}
          aria-label={t('hud.chat.title')}
        >
          {tabs}
          <Collapse isOpen={chat.isOpen}>{body}</Collapse>
        </section>
      )}

      <ProfileModal {...profileModal} />
    </>
  );
}
