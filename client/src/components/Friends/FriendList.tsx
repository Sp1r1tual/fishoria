import { useTranslation } from 'react-i18next';

import type { IFriend } from '@/common/types';

import { SkeletonImage } from '../UI/skeletons/SkeletonImage/SkeletonImage';
import { FriendActions } from './FriendActions';
import { FriendPlace } from './FriendPlace';
import { FriendTools } from './FriendTools';

import { resolveAvatarImg } from '@/common/utils/avatar.util';

import styles from './Friends.module.css';

interface IFriendListProps {
  title: string;
  players: IFriend[];
  /** Nobody else's whereabouts are known. */
  areFriends?: boolean;
  onOpen: (userId: string) => void;
}

export function FriendList({
  title,
  players,
  areFriends = false,
  onOpen,
}: IFriendListProps) {
  const { t } = useTranslation();

  if (players.length === 0) return null;

  return (
    <section className={`panel ${styles.section}`}>
      <h2 className={styles.title}>
        {title}
        <span>{players.length}</span>
      </h2>
      <ul className={styles.list}>
        {players.map(({ id, username, avatar, level }) => (
          <li key={id} className={`panel-inset ${styles.row}`}>
            <button
              type="button"
              className={styles.person}
              onClick={() => onOpen(id)}
            >
              <SkeletonImage
                src={resolveAvatarImg(avatar)}
                fallbackSrc={resolveAvatarImg(null)}
                alt=""
                wrapperClassName={styles.avatar}
                imgProps={{ referrerPolicy: 'no-referrer' }}
              />
              <span className={styles.info}>
                <span className={styles.name}>{username}</span>
                <span className={styles.meta}>
                  {t('mainMenu.level', { level })}
                  {areFriends && <FriendPlace friendId={id} />}
                </span>
              </span>
            </button>
            {areFriends ? (
              <FriendTools friend={{ id, username }} />
            ) : (
              <FriendActions userId={id} username={username} />
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
