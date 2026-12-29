import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { WoodyButton } from '../UI/buttons/WoodyButton/WoodyButton';
import { ConfirmChoiceModal } from '../UI/modals/ConfirmChoiceModal/ConfirmChoiceModal';
import { FriendCompare } from './FriendCompare';

import { useAppDispatch } from '@/hooks/core/useAppStore';
import { useFriendLake } from '@/hooks/game/useFriendLake';
import {
  getRelation,
  useFriendMutation,
  useFriendsQuery,
} from '@/queries/friends.queries';
import { openConversation } from '@/store/slices/uiSlice';

import styles from './Friends.module.css';

interface IFriendPanelProps {
  userId: string;
  username: string;
}

/** What the profile of another player has below the achievements. */
export function FriendPanel({ userId, username }: IFriendPanelProps) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const { data: lists } = useFriendsQuery();
  const { getLake, goTo } = useFriendLake();
  const { mutate, isPending } = useFriendMutation();
  const [isAsking, setIsAsking] = useState(false);

  if (!lists) return null;

  const relation = getRelation(lists, userId);
  if (relation === 'blocked') return null;

  const lake = getLake(userId);

  return (
    <>
      {relation === 'friend' && (
        <>
          <FriendCompare friendId={userId} username={username} />
          <div className={styles.tools}>
            <WoodyButton
              type="button"
              variant="brown"
              label={t('friends.write')}
              onClick={() =>
                dispatch(openConversation({ id: userId, username }))
              }
            />
            {lake && (
              <WoodyButton
                type="button"
                variant={lake.isLocked ? 'glass' : 'green'}
                disabled={lake.isLocked}
                label={
                  lake.isLocked
                    ? t('lakeSelect.opensAt', { level: lake.unlockLevel })
                    : t('friends.goToFriend')
                }
                onClick={() => goTo(lake.id)}
              />
            )}
          </div>
        </>
      )}

      <button
        type="button"
        className={styles.block}
        onClick={() => setIsAsking(true)}
      >
        {t('friends.block')}
      </button>

      <ConfirmChoiceModal
        isOpen={isAsking}
        title={t('friends.block')}
        message={t('friends.blockQuestion', { name: username })}
        confirmLabel={t('friends.blockShort')}
        confirmButtonVariant="red"
        isLoading={isPending}
        onConfirm={() =>
          mutate(
            { action: 'block', userId },
            { onSettled: () => setIsAsking(false) },
          )
        }
        onCancel={() => setIsAsking(false)}
      />
    </>
  );
}
