import { useTranslation } from 'react-i18next';

import { FriendNetworkNote } from '@/components/Friends/FriendNetworkNote';
import { FriendPlace } from '@/components/Friends/FriendPlace';
import { CircleButton } from '@/components/UI/buttons/CircleButton/CircleButton';
import { LineIcon } from '@/components/UI/icons/LineIcon';

import { useAppDispatch } from '@/hooks/core/useAppStore';
import { useSortedFriends } from '@/hooks/game/useSortedFriends';
import {
  useFriendMutation,
  useFriendsQuery,
  useUnreadMessages,
} from '@/queries/friends.queries';
import { openConversation } from '@/store/slices/uiSlice';

import styles from './GameChat.module.css';

/** Requests and friends beside the chat of the lake. */
export function ChatFriends() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const { data: lists } = useFriendsQuery();
  const friends = useSortedFriends();
  const unread = useUnreadMessages();
  const { mutate, isPending } = useFriendMutation();

  const renderAnswer = (
    userId: string,
    username: string,
    isAccept: boolean,
  ) => {
    const label = t(`friends.actions.${isAccept ? 'accept' : 'refuse'}`);
    return (
      <CircleButton
        variant={isAccept ? 'green' : 'brown'}
        size="sm"
        title={label}
        ariaLabel={`${label}: ${username}`}
        disabled={isPending}
        icon={
          <LineIcon size="64%" strokeWidth={3.4}>
            <path
              d={isAccept ? 'M5 13l4.5 4.5L19 7' : 'M6 6l12 12M18 6 6 18'}
            />
          </LineIcon>
        }
        onClick={() =>
          mutate({ action: isAccept ? 'accept' : 'remove', userId })
        }
      />
    );
  };

  const incoming = lists?.incoming ?? [];

  return (
    <>
      <FriendNetworkNote />
      {incoming.map(({ id, username }) => (
        <div key={id} className={styles.person}>
          <p className={styles.request}>
            {t('friends.wants', { name: username })}
          </p>
          {renderAnswer(id, username, true)}
          {renderAnswer(id, username, false)}
        </div>
      ))}
      {friends.map((friend) => (
        <div key={friend.id} className={styles.person}>
          <button
            type="button"
            onClick={() => dispatch(openConversation(friend))}
          >
            <b>{friend.username}</b>
            <span className={styles.where}>
              <FriendPlace friendId={friend.id} />
            </span>
          </button>
          {(unread[friend.id] ?? 0) > 0 && (
            <span className={styles.badge}>{unread[friend.id]}</span>
          )}
        </div>
      ))}
      {lists && friends.length === 0 && incoming.length === 0 && (
        <p className={styles.empty}>{t('friends.emptyShort')}</p>
      )}
    </>
  );
}
