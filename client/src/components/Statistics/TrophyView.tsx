import { useEffect, useEffectEvent, type PointerEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { useClickSound } from '@/hooks/audio/useSoundEffect';
import { useFormatNumber } from '@/hooks/ui/useFormatNumber';

import { ChevronIcon } from '../UI/icons/ChevronIcon';
import { Medal } from '../UI/Medal/Medal';
import { ProgressBar } from '../UI/ProgressBar/ProgressBar';
import { StatCells } from '../UI/StatCells/StatCells';
import { Modal } from '../UI/modals/Modal/Modal';

import { FISH_SPECIES } from '@/common/configs/game';
import { getBaitName } from '@/common/utils/bait.util';
import {
  formatWeight,
  getMedalWeight,
  MEDALS,
} from '@/common/utils/fish.utils';
import { getPercent } from '@/common/utils/percent.util';
import type { ITrophy } from '@/common/utils/trophy.util';
import { formatDecimal, formatRange } from '@/common/utils/number.util';

import styles from './TrophyView.module.css';

interface ITrophyViewProps {
  trophy: ITrophy;
  onClose: () => void;
  onStep: (step: 1 | -1) => void;
}

const turn = (e: PointerEvent<HTMLElement>) => {
  const { left, top, width, height } = e.currentTarget.getBoundingClientRect();
  const x = (e.clientX - left) / width;
  const y = (e.clientY - top) / height;
  const { style } = e.currentTarget;
  style.setProperty('--turn-y', `${(x - 0.5) * 34}deg`);
  style.setProperty('--turn-x', `${(0.5 - y) * 22}deg`);
};

const release = (e: PointerEvent<HTMLElement>) => {
  e.currentTarget.style.setProperty('--turn-x', '0deg');
  e.currentTarget.style.setProperty('--turn-y', '0deg');
};

export function TrophyView({ trophy, onClose, onStep }: ITrophyViewProps) {
  const { t } = useTranslation();
  const formatNumber = useFormatNumber();
  const playClick = useClickSound();

  const { speciesId, record, medal, smallest, count, totalWeight } = trophy;
  const { imageUrl, weightRange, preferredBaits } = FISH_SPECIES[speciesId];
  const kg = t('units.kg');
  const nextMedal = MEDALS[medal ? MEDALS.indexOf(medal) + 1 : 0];

  const step = (direction: 1 | -1) => {
    playClick();
    onStep(direction);
  };

  const handleKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'ArrowRight') step(1);
  });

  useEffect(() => {
    const listener = (e: KeyboardEvent) => handleKey(e);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={t(`fish.${speciesId}.name`)}
      showCloseButton
      maxWidth="640px"
    >
      <div className={styles.view}>
        <div
          className={styles.stage}
          onPointerMove={turn}
          onPointerLeave={release}
          onPointerCancel={release}
        >
          <div
            key={speciesId}
            className={`${styles.mount} ${record ? '' : styles.missing}`}
          >
            <span className={styles.board} />
            <img src={imageUrl} alt="" draggable={false} />
          </div>
          <button
            type="button"
            className={`${styles.arrow} ${styles.back}`}
            aria-label={t('statistics.previous')}
            onClick={() => step(-1)}
          >
            <ChevronIcon />
          </button>
          <button
            type="button"
            className={`${styles.arrow} ${styles.forward}`}
            aria-label={t('statistics.next')}
            onClick={() => step(1)}
          >
            <ChevronIcon />
          </button>
        </div>

        <div className={styles.info}>
          {record ? (
            <>
              <div className={styles.record}>
                {medal && <Medal medal={medal} className={styles.medal} />}
                <div>
                  <p className={styles.weight}>
                    {formatWeight(record)} {kg}
                  </p>
                  <p>{t(medal ? `medals.${medal}` : 'medals.none')}</p>
                </div>
              </div>

              <div className={styles.scale}>
                <ProgressBar
                  value={record}
                  max={weightRange.max}
                  className={styles.bar}
                >
                  {MEDALS.map((id) => (
                    <i
                      key={id}
                      className={styles[id]}
                      style={{
                        left: `${getPercent(getMedalWeight(speciesId, id), weightRange.max)}%`,
                      }}
                    />
                  ))}
                </ProgressBar>
                <p>
                  {nextMedal
                    ? t(`statistics.nextMedal.${nextMedal}`, {
                        weight: formatWeight(
                          getMedalWeight(speciesId, nextMedal),
                        ),
                      })
                    : t('statistics.bestMedal')}
                  <span>
                    {t('statistics.upTo', {
                      weight: formatDecimal(weightRange.max),
                    })}
                  </span>
                </p>
              </div>

              <StatCells
                cells={[
                  { label: t('statistics.count'), value: formatNumber(count) },
                  {
                    label: t('statistics.minWeight'),
                    value: `${formatWeight(smallest)} ${kg}`,
                  },
                  {
                    label: t('statistics.speciesWeight'),
                    value: `${formatWeight(totalWeight)} ${kg}`,
                  },
                ]}
              />
            </>
          ) : (
            <div className={`panel-inset ${styles.hint}`}>
              <p className={styles.hintTitle}>
                {t('statistics.notCaughtHere')}
              </p>
              <p>{t(`fish.${speciesId}.description`)}</p>
              <p>
                {t('guide.favoredBaits')}:{' '}
                <b>
                  {preferredBaits.map((id) => getBaitName(t, id)).join(', ') ||
                    t('guide.any')}
                </b>
              </p>
              <p>
                {t('guide.weightRange')}:{' '}
                <b>
                  {formatRange(weightRange.min, weightRange.max)} {kg}
                </b>
              </p>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
