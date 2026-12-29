import { useTranslation } from 'react-i18next';

import type { FriendActionType } from '@/common/types';

import { WoodyButton } from '../UI/buttons/WoodyButton/WoodyButton';

import {
  getRelation,
  useFriendMutation,
  useFriendsQuery,
} from '@/queries/friends.queries';

import styles from './Friends.module.css';

interface IFriendActionsProps {
  userId: string;
  username: string;
}

/** For a line of a list. A friend is removed only in the profile. */
export function FriendActions({ userId, username }: IFriendActionsProps) {
  const { t } = useTranslation();
  const { data: lists } = useFriendsQuery();
  const { mutate, isPending } = useFriendMutation();

  if (!lists) return null;

  const relation = getRelation(lists, userId);
  if (relation === 'friend') return null;

  const renderButton = (
    variant: 'green' | 'brown',
    name: string,
    action: FriendActionType,
  ) => (
    <WoodyButton
      type="button"
      variant={variant}
      size="sm"
      disabled={isPending}
      onClick={() => mutate({ action, userId })}
      label={t(`friends.short.${name}`)}
      aria-label={`${t(`friends.actions.${name}`)}: ${username}`}
    />
  );

  return (
    <div className={styles.actions}>
      {relation === 'none' && renderButton('green', 'add', 'add')}
      {relation === 'outgoing' && renderButton('brown', 'cancel', 'remove')}
      {relation === 'blocked' && renderButton('brown', 'unblock', 'unblock')}
      {relation === 'incoming' && (
        <>
          {renderButton('green', 'accept', 'accept')}
          {renderButton('brown', 'refuse', 'remove')}
        </>
      )}
    </div>
  );
}
