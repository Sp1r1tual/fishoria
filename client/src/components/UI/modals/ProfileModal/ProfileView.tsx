import { useTranslation } from 'react-i18next';

import type {
  ConnectionStatusType,
  IPublicPlayerProfile,
} from '@/common/types';

import { FriendPanel } from '../../../Friends/FriendPanel';
import { OnlineDot } from '../../OnlineDot/OnlineDot';
import { WoodyButton } from '../../buttons/WoodyButton/WoodyButton';
import { ProfileHero } from './ProfileHero';
import { ProfileTrophies } from './ProfileTrophies';

import { resolveAvatarImg } from '@/common/utils/avatar.util';
import { formatDate } from '@/common/utils/date.util';

import styles from './ProfileModal.module.css';

interface IProfileViewProps {
  player: IPublicPlayerProfile;
  isOwn: boolean;
  status: ConnectionStatusType;
  onEdit?: () => void;
}

export function ProfileView({
  player,
  isOwn,
  status,
  onEdit,
}: IProfileViewProps) {
  const { t } = useTranslation();

  const { user, level, createdAt } = player;

  return (
    <div className={styles.view}>
      <ProfileHero
        avatar={resolveAvatarImg(user.avatar)}
        username={user.username}
        role={user.role || 'PLAYER'}
        isAvatarLink
      >
        <p className={styles.since}>{t('mainMenu.level', { level })}</p>
        <p className={styles.since}>
          <OnlineDot status={status} />
          {t('profile.since', {
            date: formatDate(createdAt || user.createdAt),
          })}
        </p>
      </ProfileHero>

      <ProfileTrophies
        earnedIds={player.playerAchievements?.map((a) => a.achievementId) ?? []}
      />

      {!isOwn && <FriendPanel userId={user.id} username={user.username} />}

      {onEdit && (
        <WoodyButton
          variant="brown"
          className={styles.edit}
          onClick={onEdit}
          label={t('profile.edit')}
        />
      )}
    </div>
  );
}
