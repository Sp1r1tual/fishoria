import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';

import { useFormatNumber } from '@/hooks/ui/useFormatNumber';

import { CabinBackdrop } from '../UI/Cabin/Cabin';
import { CategoryTabs } from '../UI/CategoryTabs/CategoryTabs';
import { ProgressSummary } from '../UI/ProgressSummary/ProgressSummary';
import { ScreenContainer } from '../UI/ScreenContainer/ScreenContainer';
import { TrophyRoom } from './TrophyRoom';

import { usePlayerQuery } from '@/queries/player.queries';

import { FISH_SPECIES, LAKES } from '@/common/configs/game';
import { getCatchTotals, parseStat } from '@/common/utils/lake-stats.util';

import statisticsIcon from '@/assets/ui/statistics.webp';

import styles from './Statistics.module.css';

export function Statistics() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const formatNumber = useFormatNumber();
  const { data: player } = usePlayerQuery();
  const [lakeId, setLakeId] = useState(LAKES[0].id);

  const lakeStats = player?.lakeStats ?? [];
  const totals = getCatchTotals(lakeStats);
  const caught = new Set(
    lakeStats.flatMap(({ records }) => Object.keys(parseStat(records))),
  );
  const speciesCount = Object.keys(FISH_SPECIES).length;
  const lake = LAKES.find(({ id }) => id === lakeId) ?? LAKES[0];

  return (
    <ScreenContainer
      title={t('statistics.title')}
      titleIcon={statisticsIcon}
      onBack={() => navigate('/')}
      width="lg"
      backdrop={<CabinBackdrop />}
    >
      <div className={styles.page}>
        <ProgressSummary
          label={`${t('statistics.collection')}: ${caught.size} / ${speciesCount}`}
          value={caught.size}
          max={speciesCount}
          isCompact
        >
          <span className={styles.totals}>
            <span>{t('profile.caught')}: </span>
            <b>{formatNumber(totals.count)}</b>
            <i aria-hidden="true">·</i>
            <b>
              {formatNumber(Math.round(totals.weight))} {t('units.kg')}
            </b>
          </span>
        </ProgressSummary>

        <CategoryTabs
          tabs={LAKES.map(({ id }) => ({ id, label: t(`lakes.${id}.name`) }))}
          activeTab={lake.id}
          onChange={setLakeId}
        >
          <TrophyRoom
            lake={lake}
            stats={lakeStats.find((stats) => stats.lakeId === lake.id)}
            isLocked={!!player && player.level < lake.unlockLevel}
          />
        </CategoryTabs>
      </div>
    </ScreenContainer>
  );
}
