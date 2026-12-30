import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import type { ConversationType } from '@/common/types';

import { ChatInput } from '../HUD/GameChat/ChatInput';
import { Modal } from '../UI/modals/Modal/Modal';
import { Spinner } from '../UI/Spinner/Spinner';
import { FriendNetworkNote } from './FriendNetworkNote';
import { FriendPlace } from './FriendPlace';
import { ReadMark } from './ReadMark';

import { useAppDispatch, useAppSelector } from '@/hooks/core/useAppStore';
import { usePageVisible } from '@/hooks/core/usePageVisible';
import {
  FRIENDS_KEYS,
  useFriendsQuery,
  useMessagesQuery,
  useUnreadMessages,
} from '@/queries/friends.queries';
import { FriendsService } from '@/services/friends.service';
import { closeConversation } from '@/store/slices/uiSlice';

import { formatDate } from '@/common/utils/date.util';

import styles from './Conversation.module.css';

/** The same limit as on the server. */
const MAX_LENGTH = 300;

export function Conversation({ friend }: { friend: ConversationType }) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const listRef = useRef<HTMLOListElement>(null);
  const isConnected = useAppSelector(
    (s) => s.online.connectionStatus === 'online',
  );
  const { data: lists } = useFriendsQuery();
  const { data: messages, isError } = useMessagesQuery(friend.id);
  const unread = useUnreadMessages()[friend.id] ?? 0;

  const isVisible = usePageVisible();

  const close = () => dispatch(closeConversation());

  // The other one may end the friendship while the messages are open.
  const isOver = !!lists && !lists.friends.some(({ id }) => id === friend.id);
  useEffect(() => {
    if (isOver) dispatch(closeConversation());
  }, [isOver, dispatch]);

  useEffect(() => {
    if (!isConnected || !isVisible || unread === 0) return;
    FriendsService.markRead(friend.id);
    queryClient.setQueryData<Record<string, number>>(
      FRIENDS_KEYS.unread,
      (old) => ({ ...old, [friend.id]: 0 }),
    );
  }, [isConnected, isVisible, unread, friend.id, queryClient]);

  const lastId = messages?.at(-1)?.id;
  useEffect(() => {
    const list = listRef.current;
    if (!list || !lastId) return;
    // Also when the on-screen keyboard makes the list lower.
    const observer = new ResizeObserver(() =>
      list.scrollTo({ top: list.scrollHeight }),
    );
    observer.observe(list);
    list.scrollTo({ top: list.scrollHeight });
    return () => observer.disconnect();
  }, [lastId]);

  const renderMessages = () => {
    if (!messages) {
      if (!isConnected) return null;
      return isError ? (
        <p className={styles.empty}>{t('friends.messagesError')}</p>
      ) : (
        <Spinner size="lg" />
      );
    }
    if (messages.length === 0) {
      return <p className={styles.empty}>{t('friends.noMessages')}</p>;
    }
    return (
      <ol ref={listRef} className={styles.list} role="log">
        {messages.map(({ id, senderId, text, createdAt, readAt }, index) => {
          const isMine = senderId !== friend.id;
          const day = formatDate(createdAt);
          const isNewDay = day !== formatDate(messages[index - 1]?.createdAt);
          return (
            <li key={id} className={isMine ? styles.mine : ''}>
              {isNewDay && <p className={styles.day}>{day}</p>}
              <p className={styles.text}>
                {text}
                <span className={styles.meta}>
                  <time dateTime={createdAt}>
                    {formatDate(createdAt, 'time')}
                  </time>
                  {isMine && <ReadMark isRead={!!readAt} />}
                </span>
              </p>
            </li>
          );
        })}
      </ol>
    );
  };

  return (
    <Modal
      isOpen
      onClose={close}
      title={friend.username}
      maxWidth="520px"
      showCloseButton
      isOnTop
      disableScroll
      isAboveKeyboard
    >
      <div className={styles.window}>
        <div className={styles.place}>
          <FriendPlace friendId={friend.id} />
        </div>
        <FriendNetworkNote />
        <div className={styles.messages}>{renderMessages()}</div>
        <div className={styles.input}>
          <ChatInput
            isConnected={isConnected}
            maxLength={MAX_LENGTH}
            onSend={(text) => FriendsService.sendMessage(friend.id, text)}
          />
        </div>
      </div>
    </Modal>
  );
}
