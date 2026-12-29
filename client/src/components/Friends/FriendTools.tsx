import { useTranslation } from 'react-i18next';

import type { ConversationType } from '@/common/types';

import { CircleButton } from '../UI/buttons/CircleButton/CircleButton';
import { ChatIcon } from '../UI/icons/ChatIcon';

import { useAppDispatch } from '@/hooks/core/useAppStore';
import { useFriendLake } from '@/hooks/game/useFriendLake';
import { useUnreadMessages } from '@/queries/friends.queries';
import { openConversation } from '@/store/slices/uiSlice';

import boatIcon from '@/assets/ui/boat.webp';

import styles from './Friends.module.css';

/** For a line of the list of friends: write, or go to their lake. */
export function FriendTools({ friend }: { friend: ConversationType }) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const { getLake, goTo } = useFriendLake();
  const unread = useUnreadMessages()[friend.id] ?? 0;
  const lake = getLake(friend.id);

  return (
    <div className={styles.round}>
      {lake && !lake.isLocked && (
        <CircleButton
          variant="green"
          size="lg"
          title={t('friends.goTo', { lake: t(`lakes.${lake.id}.name`) })}
          icon={<img src={boatIcon} alt="" className={styles.boat} />}
          onClick={() => goTo(lake.id)}
        />
      )}
      <span className={styles.write}>
        <CircleButton
          variant="brown"
          size="lg"
          title={t('friends.write')}
          ariaLabel={`${t('friends.write')}: ${friend.username}`}
          icon={<ChatIcon />}
          onClick={() => dispatch(openConversation(friend))}
        />
        {unread > 0 && (
          <span className={styles.unread}>{unread > 99 ? '99+' : unread}</span>
        )}
      </span>
    </div>
  );
}
