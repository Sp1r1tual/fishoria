import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';

import type { ILakeStatMetadata } from '@/common/types';

import { ScreenContainer } from '../UI/ScreenContainer/ScreenContainer';
import { Collapse } from '../UI/Collapse/Collapse';
import { ExpandButton } from '../UI/buttons/ExpandButton/ExpandButton';

import { usePlayerQuery } from '@/queries/player.queries';

import { LAKES } from '@/common/configs/game';

import statisticsIcon from '@/assets/ui/statistics.webp';
import { activateOnKey } from '@/common/utils/a11y.util';

import styles from './Statistics.module.css';

/** The server may send these fields as JSON text. */
const parseStat = (
  value: string | Record<string, number> | null | undefined,
): Record<string, number> =>
  (typeof value === 'string' ? JSON.parse(value) : value) || {};

export function Statistics() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { data: player } = usePlayerQuery();

  const lakeStats = player?.lakeStats || [];

  const [expandedLakeId, setExpandedLakeId] = useState<string | null>(null);

  return (
    <ScreenContainer
      title={t('statistics.title')}
      titleIcon={statisticsIcon}
      onBack={() => navigate('/')}
      width="md"
    >
      <section className={styles['statistics__grid']}>
        {LAKES.map((lake) => {
          const stats = lakeStats.find(
            (s: ILakeStatMetadata) => s.lakeId === lake.id,
          );

          const records = parseStat(stats?.records);
          const minWeights = parseStat(stats?.minWeights);
          const speciesCounts = parseStat(stats?.speciesCounts);
          const speciesWeights = parseStat(stats?.speciesWeights);

          const fishIds = Object.keys(records);
          const isExpanded = expandedLakeId === lake.id;

          return (
            <article
              key={lake.id}
              className={`glass ${styles['stats-card']} ${isExpanded ? styles['stats-card--expanded'] : ''}`}
            >
              <div className={styles['stats-card__header-preview']}>
                <img
                  src={lake.timeOfDayConfig.day.bgImageUrl}
                  alt=""
                  className={styles['stats-card__preview-img']}
                />
                <div className={styles['stats-card__overlay']} />
              </div>

              <div className={styles['stats-card__body']}>
                <div className={styles['stats-card__main-info']}>
                  <h3 className={styles['stats-card__title']}>
                    {t(`lakes.${lake.id}.name`)}
                  </h3>

                  <div className={styles['stats-card__summaries']}>
                    <div className={styles['stats-card__summary-item']}>
                      {t('statistics.totalCaught')}:{' '}
                      <span>{stats?.totalCaught ?? 0}</span>
                    </div>
                    <div className={styles['stats-card__summary-item']}>
                      {t('statistics.totalWeight')}:{' '}
                      <span>
                        {(stats?.totalWeight ?? 0).toFixed(2)} {t('units.kg')}
                      </span>
                    </div>
                  </div>
                </div>

                <div
                  className={styles['stats-card__toggle']}
                  role="button"
                  tabIndex={0}
                  onKeyDown={activateOnKey}
                  aria-expanded={isExpanded}
                  onClick={() => setExpandedLakeId(isExpanded ? null : lake.id)}
                >
                  <span>{t('statistics.details')}</span>

                  <ExpandButton isExpanded={isExpanded} />
                </div>

                <Collapse
                  isOpen={isExpanded}
                  className={styles['stats-card__details']}
                >
                  <div className={styles['stats-card__species-list']}>
                    {fishIds.length === 0 ? (
                      <div className={styles['stats-card__empty']}>
                        {t('statistics.noRecords')}
                      </div>
                    ) : (
                      fishIds.map((fishId) => {
                        const maxWeight = records[fishId] || 0;
                        const minWeight = minWeights[fishId] ?? 0;
                        const totalWeight = speciesWeights[fishId] ?? 0;
                        const count = speciesCounts[fishId] ?? 1;
                        const name = t(`fish.${fishId}.name`);

                        return (
                          <div
                            key={fishId}
                            className={styles['stats-card__species-item']}
                          >
                            <div
                              className={styles['stats-card__species-header']}
                            >
                              <span
                                className={styles['stats-card__species-name']}
                              >
                                {name}
                              </span>
                              <span
                                className={styles['stats-card__species-count']}
                              >
                                ×{count}
                              </span>
                            </div>
                            <div className={styles['stats-card__species-grid']}>
                              <div className={styles['stats-card__spec-data']}>
                                <span
                                  className={styles['stats-card__spec-label']}
                                >
                                  {t('statistics.minWeight')}:
                                </span>
                                <span>
                                  {minWeight.toFixed(3)} {t('units.kg')}
                                </span>
                              </div>
                              <div className={styles['stats-card__spec-data']}>
                                <span
                                  className={styles['stats-card__spec-label']}
                                >
                                  {t('statistics.maxWeight')}:
                                </span>
                                <span>
                                  {maxWeight.toFixed(3)} {t('units.kg')}
                                </span>
                              </div>
                              <div className={styles['stats-card__spec-data']}>
                                <span
                                  className={styles['stats-card__spec-label']}
                                >
                                  {t('statistics.speciesWeight')}:
                                </span>
                                <span>
                                  {totalWeight.toFixed(2)} {t('units.kg')}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </Collapse>
              </div>
            </article>
          );
        })}
      </section>
    </ScreenContainer>
  );
}
