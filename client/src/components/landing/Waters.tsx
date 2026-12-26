import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FISH_SPECIES, LAKES } from '@/common/configs/game';

import { Crossfade } from './Crossfade';

import styles from './Waters.module.css';

const HALVES = ['day', 'night'] as const;

export const Waters = () => {
  const { t } = useTranslation();
  const [lakeId, setLakeId] = useState(LAKES[0].id);
  const [half, setHalf] = useState<(typeof HALVES)[number]>('day');

  const lake = LAKES.find(({ id }) => id === lakeId) ?? LAKES[0];
  const name = t(`lakes.${lake.id}.name`);

  return (
    <>
      <div className={styles.view}>
        <Crossfade src={lake.timeOfDayConfig[half].bgImageUrl} alt={name} />
      </div>

      <div
        className={styles.halves}
        role="group"
        aria-label={t('landing.waters.timeOfDay')}
      >
        {HALVES.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={half === value}
            onClick={() => setHalf(value)}
          >
            {t(`landing.waters.${value}`)}
          </button>
        ))}
      </div>

      <div className={styles.info} aria-live="polite">
        <h3>{name}</h3>
        <p className={styles.description}>
          {t(`lakes.${lake.id}.description`)}
        </p>
        <p className={styles.depth}>
          {t('hud.depth')}{' '}
          <b>
            {lake.depthMap.minDepth}–{lake.depthMap.maxDepth} {t('units.m')}
          </b>
        </p>
        <ul className={styles.fish} aria-label={t('lakeSelect.fish')}>
          {lake.fishSpawns.species?.map(({ speciesId }) => {
            const fishName = t(`fish.${speciesId}.name`);
            return (
              <li key={speciesId} title={fishName}>
                <img
                  src={FISH_SPECIES[speciesId].imageUrl}
                  alt={fishName}
                  loading="lazy"
                />
              </li>
            );
          })}
        </ul>
      </div>

      <div
        className={styles.strip}
        role="group"
        aria-label={t('landing.waters.choose')}
      >
        {LAKES.map(({ id, timeOfDayConfig }) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === lake.id}
            onClick={() => setLakeId(id)}
          >
            <img
              src={timeOfDayConfig[half].thumbnailUrl}
              alt=""
              loading="lazy"
            />
            <span>{t(`lakes.${id}.name`)}</span>
          </button>
        ))}
      </div>
    </>
  );
};
