import { useTranslation } from 'react-i18next';

import type {
  ConnectionStatusType,
  IPlayerProfile,
  IPublicPlayerProfile,
} from '@/common/types';

import { useFormatNumber } from '@/hooks/ui/useFormatNumber';

import { OnlineDot } from '../../OnlineDot/OnlineDot';
import { ProgressBar } from '../../ProgressBar/ProgressBar';
import { StatCells } from '../../StatCells/StatCells';
import { WoodyButton } from '../../buttons/WoodyButton/WoodyButton';
import { ProfileHero } from './ProfileHero';
import { ProfileTrophies } from './ProfileTrophies';

import { FISH_SPECIES } from '@/common/configs/game';
import { resolveAvatarImg } from '@/common/utils/avatar.util';
import { formatDate } from '@/common/utils/date.util';
import { getXpNeededForLevel } from '@/common/utils/experience.util';
import { formatWeight } from '@/common/utils/fish.utils';
import { getCatchTotals } from '@/common/utils/lake-stats.util';

import styles from './ProfileModal.module.css';

interface IProfileViewProps {
  player: IPublicPlayerProfile;
  /** The player's own profile: about others the server tells less. */
  own?: IPlayerProfile;
  status: ConnectionStatusType;
  onEdit?: () => void;
}

export function ProfileView({
  player,
  own,
  status,
  onEdit,
}: IProfileViewProps) {
  const { t } = useTranslation();
  const formatNumber = useFormatNumber();

  const { user, level, createdAt } = player;
  const totals = own && getCatchTotals(own.lakeStats ?? []);
  const xpNeeded = getXpNeededForLevel(level);
  const kg = t('units.kg');

  return (
    <div className={`${styles.view} ${own ? styles.own : ''}`}>
      <ProfileHero
        avatar={resolveAvatarImg(user.avatar)}
        username={user.username}
        role={user.role || 'PLAYER'}
        isAvatarLink
      >
        {!own && (
          <p className={styles.since}>{t('mainMenu.level', { level })}</p>
        )}
        <p className={styles.since}>
          <OnlineDot status={status} />
          {t('profile.since', {
            date: formatDate(createdAt || user.createdAt),
          })}
        </p>
      </ProfileHero>

      {own && (
        <div className={`panel-inset ${styles.xp}`}>
          <p>
            {t('mainMenu.level', { level })}
            <span>
              {formatNumber(own.xp)} / {formatNumber(xpNeeded)} XP
            </span>
          </p>
          <ProgressBar
            value={own.xp}
            max={xpNeeded}
            color="green"
            className={styles.bar}
          />
        </div>
      )}

      {totals && (
        <StatCells
          className={styles.stats}
          cells={[
            { label: t('profile.caught'), value: formatNumber(totals.count) },
            {
              label: t('statistics.totalWeight'),
              value: `${formatNumber(Math.round(totals.weight))} ${kg}`,
            },
            {
              label:
                totals.record && FISH_SPECIES[totals.record.speciesId]
                  ? t('profile.record', {
                      fish: t(`fish.${totals.record.speciesId}.name`),
                    })
                  : t('statistics.maxWeight'),
              value: totals.record
                ? `${formatWeight(totals.record.weight)} ${kg}`
                : '–',
            },
          ]}
        />
      )}

      <ProfileTrophies
        earnedIds={player.playerAchievements?.map((a) => a.achievementId) ?? []}
      />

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
