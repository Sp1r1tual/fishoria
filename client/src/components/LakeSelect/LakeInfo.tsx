import { useTranslation } from 'react-i18next';

import type { ILakeConfig, ILakeStatMetadata } from '@/common/types';

import { GameClock } from '../UI/GameClock/GameClock';
import { PersonIcon } from '../UI/icons/PersonIcon';
import { StatBadge } from '../UI/StatBadge/StatBadge';
import { WeatherStatus } from '../UI/WeatherStatus/WeatherStatus';
import { WoodyButton } from '../UI/buttons/WoodyButton/WoodyButton';

import { useAppDispatch, useAppSelector } from '@/hooks/core/useAppStore';
import { openWeatherModal } from '@/store/slices/uiSlice';

import { FISH_SPECIES } from '@/common/configs/game';
import { getTrophies } from '@/common/utils/trophy.util';
import { formatRange } from '@/common/utils/number.util';

import { hyphenate } from '@/common/utils/hyphenate.util';

import styles from './LakeInfo.module.css';

interface ILakeInfoProps {
  lake: ILakeConfig;
  stats?: ILakeStatMetadata;
  isLocked: boolean;
  isFromLeft: boolean;
  onGo: () => void;
}

export function LakeInfo({
  lake,
  stats,
  isLocked,
  isFromLeft,
  onGo,
}: ILakeInfoProps) {
  const dispatch = useAppDispatch();
  const { t } = useTranslation();
  const onlineMode = useAppSelector((s) => s.settings.onlineMode);
  const chatStatus = useAppSelector((s) => s.online.connectionStatus);
  const online = useAppSelector((s) => s.online.lakesOnlineStats[lake.id]);

  const fish = getTrophies(lake.id, stats);
  const caughtCount = fish.filter(({ record }) => record).length;

  return (
    <article className={`${styles.info} ${isFromLeft ? styles.from_left : ''}`}>
      <div className={styles.head}>
        <h1>{t(`lakes.${lake.id}.name`)}</h1>
        {onlineMode && (
          <StatBadge
            variant="online"
            title={t('hud.online')}
            label={chatStatus === 'error' ? 'x' : (online ?? 0)}
            isLoading={chatStatus === 'connecting' || chatStatus === 'offline'}
            icon={<PersonIcon />}
          />
        )}
      </div>

      <p className={styles.description}>
        {hyphenate(t(`lakes.${lake.id}.description`))}
      </p>

      <div className={styles.facts}>
        <WeatherStatus
          className={`${styles.fact} ${styles.weather}`}
          onClick={() => dispatch(openWeatherModal())}
        />
        <GameClock className={styles.fact} iconClassName={styles.clock} />
        <span className={styles.fact}>
          {t('hud.depth')}{' '}
          <b>
            {formatRange(lake.depthMap.minDepth, lake.depthMap.maxDepth)}{' '}
            {t('units.m')}
          </b>
        </span>
      </div>

      <div className={styles.fish}>
        <p>
          {t('lakeSelect.fish')}
          <span>
            {t('lakeSelect.caught', {
              caught: caughtCount,
              total: fish.length,
            })}
          </span>
        </p>
        <ul>
          {fish.map(({ speciesId, record }) => (
            <li key={speciesId} title={t(`fish.${speciesId}.name`)}>
              <img
                src={FISH_SPECIES[speciesId].imageUrl}
                alt={t(`fish.${speciesId}.name`)}
                className={record ? '' : styles.missing}
              />
            </li>
          ))}
        </ul>
      </div>

      <WoodyButton
        id="btn-go-to-lake"
        variant={isLocked ? 'glass' : 'green'}
        size="lg"
        className={styles.go}
        disabled={isLocked}
        label={
          isLocked
            ? t('lakeSelect.opensAt', { level: lake.unlockLevel })
            : t('lakeSelect.go')
        }
        onClick={onGo}
      />
    </article>
  );
}
