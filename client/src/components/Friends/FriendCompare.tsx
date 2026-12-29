import { useTranslation } from 'react-i18next';

import { useFormatNumber } from '@/hooks/ui/useFormatNumber';

import { useFriendStats } from '@/queries/friends.queries';
import { usePlayerQuery } from '@/queries/player.queries';

import { FISH_SPECIES } from '@/common/configs/game';
import { formatWeight } from '@/common/utils/fish.utils';
import {
  getCatchTotals,
  type ICatchTotals,
} from '@/common/utils/lake-stats.util';

import styles from './FriendCompare.module.css';

interface IFriendCompareProps {
  friendId: string;
  username: string;
}

/** The catches of the player beside the catches of a friend. */
export function FriendCompare({ friendId, username }: IFriendCompareProps) {
  const { t } = useTranslation();
  const formatNumber = useFormatNumber();
  const { data: player } = usePlayerQuery();
  const { data: stats } = useFriendStats(friendId);

  if (!player || !stats) return null;

  const mine = getCatchTotals(player.lakeStats ?? []);
  const theirs = getCatchTotals(stats);
  const kg = t('units.kg');

  const rows: {
    label: string;
    getValue: (totals: ICatchTotals) => number;
    format: (totals: ICatchTotals) => string;
    getNote?: (totals: ICatchTotals) => string | undefined;
  }[] = [
    {
      label: t('profile.caught'),
      getValue: ({ count }) => count,
      format: ({ count }) => formatNumber(count),
    },
    {
      label: t('statistics.totalWeight'),
      getValue: ({ weight }) => weight,
      format: ({ weight }) => `${formatNumber(Math.round(weight))} ${kg}`,
    },
    {
      label: t('friends.biggest'),
      getValue: ({ record }) => record?.weight ?? 0,
      format: ({ record }) =>
        record ? `${formatWeight(record.weight)} ${kg}` : '–',
      getNote: ({ record }) =>
        record && FISH_SPECIES[record.speciesId]
          ? t(`fish.${record.speciesId}.name`)
          : undefined,
    },
  ];

  return (
    <table className={`panel-inset ${styles.table}`}>
      <thead>
        <tr>
          <th scope="col">{t('friends.you')}</th>
          <td />
          <th scope="col">{username}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ label, getValue, format, getNote }) => {
          const renderCell = (totals: ICatchTotals, other: ICatchTotals) => (
            <td
              className={getValue(totals) > getValue(other) ? styles.best : ''}
            >
              {format(totals)}
              {getNote?.(totals) && <small>{getNote(totals)}</small>}
            </td>
          );
          return (
            <tr key={label}>
              {renderCell(mine, theirs)}
              <th scope="row">{label}</th>
              {renderCell(theirs, mine)}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
