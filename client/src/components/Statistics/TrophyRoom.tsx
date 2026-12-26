import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { ILakeConfig, ILakeStatMetadata } from '@/common/types';

import { useFormatNumber } from '@/hooks/ui/useFormatNumber';

import { CabinWall, HangingSign, WallLamp } from '../UI/Cabin/Cabin';
import { LakeWindow } from './LakeWindow';
import { Trophy } from './Trophy';
import { TrophyView } from './TrophyView';

import { getTrophies } from '@/common/utils/trophy.util';

import styles from './TrophyRoom.module.css';

interface ITrophyRoomProps {
  lake: ILakeConfig;
  stats?: ILakeStatMetadata;
  isLocked: boolean;
}

/** The wall of one lake. */
export function TrophyRoom({ lake, stats, isLocked }: ITrophyRoomProps) {
  const { t } = useTranslation();
  const formatNumber = useFormatNumber();
  const [openedIndex, setOpenedIndex] = useState<number | null>(null);

  const trophies = getTrophies(lake.id, stats);
  const caughtCount = trophies.filter(({ record }) => record).length;
  const [main, ...others] = trophies;

  return (
    <>
      <CabinWall label={t(`lakes.${lake.id}.name`)} className={styles.wall}>
        <div className={styles.window}>
          <LakeWindow lake={lake} />
        </div>

        <div className={styles.main}>
          <WallLamp />
          <Trophy trophy={main} isMain onOpen={() => setOpenedIndex(0)} />
        </div>

        <HangingSign className={styles.sign}>
          <h2>{t(`lakes.${lake.id}.name`)}</h2>
          {isLocked ? (
            <p>{t('lakeSelect.opensAt', { level: lake.unlockLevel })}</p>
          ) : (
            <dl>
              <div>
                <dt>{t('statistics.species')}</dt>
                <dd>
                  {caughtCount} / {trophies.length}
                </dd>
              </div>
              <div>
                <dt>{t('profile.caught')}</dt>
                <dd>{formatNumber(stats?.totalCaught ?? 0)}</dd>
              </div>
              <div>
                <dt>{t('statistics.totalWeight')}</dt>
                <dd>
                  {formatNumber(Math.round(stats?.totalWeight ?? 0))}{' '}
                  {t('units.kg')}
                </dd>
              </div>
            </dl>
          )}
        </HangingSign>

        <ul className={styles.others}>
          {others.map((trophy, index) => (
            <li key={trophy.speciesId}>
              <Trophy
                trophy={trophy}
                onOpen={() => setOpenedIndex(index + 1)}
              />
            </li>
          ))}
        </ul>
      </CabinWall>

      {openedIndex !== null && (
        <TrophyView
          trophy={trophies[openedIndex]}
          onClose={() => setOpenedIndex(null)}
          onStep={(step) =>
            setOpenedIndex(
              (openedIndex + step + trophies.length) % trophies.length,
            )
          }
        />
      )}
    </>
  );
}
