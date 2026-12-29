import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import type { FriendActionType, FriendRelationType } from '@/common/types';

import { CircleButton } from '../UI/buttons/CircleButton/CircleButton';
import { LineIcon } from '../UI/icons/LineIcon';
import { ConfirmChoiceModal } from '../UI/modals/ConfirmChoiceModal/ConfirmChoiceModal';

import { useAppDispatch } from '@/hooks/core/useAppStore';
import {
  getRelation,
  useFriendMutation,
  useFriendsQuery,
} from '@/queries/friends.queries';
import { addToast } from '@/store/slices/uiSlice';

interface IFriendButtonProps {
  userId: string;
  username: string;
}

/** What the button does and the mark beside the person on it. */
const LOOKS: Record<
  FriendRelationType,
  { name: string; action: FriendActionType; mark: ReactNode }
> = {
  none: { name: 'add', action: 'add', mark: <path d="M19 8v6M16 11h6" /> },
  incoming: {
    name: 'accept',
    action: 'accept',
    mark: <path d="M16 11l2 2 4-4" />,
  },
  outgoing: {
    name: 'cancel',
    action: 'remove',
    mark: <path d="M19 7.5V11l2 1.5M23 11a4 4 0 1 1-8 0 4 4 0 0 1 8 0" />,
  },
  friend: { name: 'remove', action: 'remove', mark: <path d="M16 11h6" /> },
  blocked: {
    name: 'unblock',
    action: 'unblock',
    mark: <path d="M23 11a4 4 0 1 1-8 0 4 4 0 0 1 8 0M16.2 13.8l5.6-5.6" />,
  },
};

/** One round button for the head of a profile. */
export function FriendButton({ userId, username }: IFriendButtonProps) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const { data: lists } = useFriendsQuery();
  const { mutate, isPending } = useFriendMutation();
  const [isAsking, setIsAsking] = useState(false);

  if (!lists) return null;

  const { name, action, mark } = LOOKS[getRelation(lists, userId)];
  const isLoss = action === 'remove';
  const label = t(`friends.actions.${name}`);

  const change = () =>
    mutate(
      { action, userId },
      {
        onSuccess: (now) => {
          if (isLoss) return;
          // The other player may have asked first: then it is done at once.
          const isFriend = getRelation(now, userId) === 'friend';
          const done = isFriend ? 'friends.nowFriends' : 'friends.sent';
          dispatch(
            addToast({
              type: 'success',
              message: t(action === 'unblock' ? 'friends.unblocked' : done, {
                name: username,
              }),
            }),
          );
        },
        onSettled: () => setIsAsking(false),
      },
    );

  return (
    <>
      <CircleButton
        variant={isLoss || action === 'unblock' ? 'brown' : 'green'}
        title={label}
        ariaLabel={`${label}: ${username}`}
        disabled={isPending}
        onClick={() => (isLoss ? setIsAsking(true) : change())}
        icon={
          <LineIcon size={20} strokeWidth={2.4}>
            <path d="M15 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
            <circle cx="8.5" cy="7" r="4" />
            {mark}
          </LineIcon>
        }
      />

      <ConfirmChoiceModal
        isOpen={isAsking && isLoss}
        title={label}
        message={t(
          name === 'cancel'
            ? 'friends.cancelQuestion'
            : 'friends.removeQuestion',
          { name: username },
        )}
        confirmLabel={t(
          name === 'cancel' ? 'friends.short.cancel' : 'common.delete',
        )}
        confirmButtonVariant="red"
        isLoading={isPending}
        onConfirm={change}
        onCancel={() => setIsAsking(false)}
      />
    </>
  );
}
