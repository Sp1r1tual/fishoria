import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FISH_SPECIES, LAKES } from '@/common/configs/game';
import { useLakeView } from '@/hooks/ui/useLakeView';

import { Crossfade } from './Crossfade';

import styles from './Waters.module.css';

const HALVES = ['day', 'night'] as const;
/** The hours at which the lakes look best. */
const HOURS = { day: 13, night: 23.5 };

export const Waters = () => {
  const { t, i18n } = useTranslation();
  const [lakeId, setLakeId] = useState(LAKES[0].id);
  const [half, setHalf] = useState<(typeof HALVES)[number]>('day');

  const lake = LAKES.find(({ id }) => id === lakeId) ?? LAKES[0];
  const { bgImageUrl, thumbnailUrl } = lake.timeOfDayConfig[half];
  const name = t(`lakes.${lake.id}.name`);

  const viewRef = useRef<HTMLDivElement>(null);
  useLakeView(viewRef, { lake, hour: HOURS[half], className: styles.live });

  return (
    <>
      <div ref={viewRef} className={styles.view}>
        <Crossfade src={bgImageUrl} preview={thumbnailUrl} alt={name} />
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
          <span>{t('lakeSelect.opensAt', { level: lake.unlockLevel })}</span>
        </p>
        <ul className={styles.fish} aria-label={t('lakeSelect.fish')}>
          {lake.fishSpawns.species?.map(({ speciesId, maxWeight }) => {
            const { imageUrl, weightRange } = FISH_SPECIES[speciesId];
            return (
              <li key={speciesId}>
                <img src={imageUrl} alt="" loading="lazy" />
                <span>{t(`fish.${speciesId}.name`)}</span>
                <small>
                  {t('landing.waters.upTo', {
                    weight: (maxWeight ?? weightRange.max).toLocaleString(
                      i18n.language,
                    ),
                  })}
                </small>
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
