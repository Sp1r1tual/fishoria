import { useTranslation } from 'react-i18next';

import { OnlineDot } from '../UI/OnlineDot/OnlineDot';

import { useFriendsOnline } from '@/queries/friends.queries';

import styles from './Friends.module.css';

/** Where a friend is now. Nothing while that is not known. */
export function FriendPlace({ friendId }: { friendId: string }) {
  const { t } = useTranslation();
  const online = useFriendsOnline();

  if (!online) return null;
  if (!(friendId in online)) {
    return <span className={styles.place}>{t('friends.offline')}</span>;
  }

  const lakeId = online[friendId];
  return (
    <span className={`${styles.place} ${styles.here}`}>
      <OnlineDot status="online" size="sm" />
      {lakeId ? t(`lakes.${lakeId}.name`) : t('friends.inMenu')}
    </span>
  );
}
