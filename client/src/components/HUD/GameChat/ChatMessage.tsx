import { useTranslation } from 'react-i18next';

import type { IChatMessage } from '@/common/types';

import { LineIcon } from '@/components/UI/icons/LineIcon';
import { PeopleIcon } from '@/components/UI/icons/PeopleIcon';
import { Medal } from '@/components/UI/Medal/Medal';

import { FISH_SPECIES } from '@/common/configs/game';
import { formatDate } from '@/common/utils/date.util';
import { formatWeight, getMedal } from '@/common/utils/fish.utils';

import styles from './GameChat.module.css';

interface IChatMessageProps {
  message: IChatMessage;
  isFirstUnread: boolean;
  isFriend?: boolean;
  onOpenProfile: (userId: string) => void;
  onDelete?: (id: string) => void;
}

export function ChatMessage({
  message,
  isFirstUnread,
  isFriend = false,
  onOpenProfile,
  onDelete,
}: IChatMessageProps) {
  const { t } = useTranslation();
  const isEvent = message.type === 'system';

  return (
    <>
      {isFirstUnread && (
        <p className={styles.unreadLine}>
          {t(isEvent ? 'hud.chat.unread_events' : 'hud.chat.unread_messages')}
        </p>
      )}
      <div className={styles.message}>
        <p>
          <time dateTime={message.timestamp}>
            {formatDate(message.timestamp, 'time')}
          </time>{' '}
          <button
            type="button"
            className={`${message.isModerator ? styles.moderator : ''} ${
              isFriend ? styles.friend : ''
            }`}
            title={isFriend ? t('friends.yourFriend') : undefined}
            onClick={() => onOpenProfile(message.userId)}
          >
            {isFriend && <PeopleIcon size={11} />}
            {message.user}
          </button>{' '}
          {isEvent ? <Catch message={message} /> : message.text}
        </p>
        {onDelete && (
          <button
            type="button"
            className={styles.delete}
            onClick={() => onDelete(message.id)}
            title={t('common.delete')}
            aria-label={t('common.delete')}
          >
            <LineIcon size={12} strokeWidth={3}>
              <path d="M5 5l14 14M19 5L5 19" />
            </LineIcon>
          </button>
        )}
      </div>
    </>
  );
}

function Catch({ message }: { message: IChatMessage }) {
  const { t } = useTranslation();
  const { fishId, fish = '' } = message;
  // The server sends the unit too, always in Ukrainian.
  const weight = parseFloat(message.weight ?? '') || 0;
  const species = fishId ? FISH_SPECIES[fishId] : undefined;
  const medal = species && getMedal(species.id, weight);

  return (
    <span className={styles.catch}>
      {species && <img src={species.imageUrl} alt="" />}
      {species ? t(`fish.${species.id}.name`) : fish}
      <b>
        {formatWeight(weight)} {t('units.kg')}
      </b>
      {medal && <Medal medal={medal} className={styles.medal} />}
    </span>
  );
}
