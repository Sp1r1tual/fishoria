import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';

import { useClickSound } from '@/hooks/audio/useSoundEffect';

import { BrassPlate } from '../UI/Cabin/Cabin';
import { Medal } from '../UI/Medal/Medal';

import { FISH_SPECIES } from '@/common/configs/game';
import { formatWeight } from '@/common/utils/fish.utils';
import type { ITrophy } from '@/common/utils/trophy.util';

import styles from './Trophy.module.css';

interface ITrophyProps {
  trophy: ITrophy;
  onOpen: () => void;
  /** The biggest catch of the lake hangs in the middle of the wall. */
  isMain?: boolean;
}

/** A fish on its board. Not caught yet: only the shadow of it. */
export function Trophy({ trophy, onOpen, isMain = false }: ITrophyProps) {
  const { t } = useTranslation();
  const playClick = useClickSound();
  const { speciesId, record, medal } = trophy;
  const { imageUrl, weightRange } = FISH_SPECIES[speciesId];

  // The heavier the record, the more of the board the fish takes.
  const size = record
    ? 0.84 + 0.2 * Math.min(1, record / weightRange.max)
    : 0.84;

  return (
    <button
      type="button"
      className={`${styles.trophy} ${isMain ? styles.main : ''} ${
        record ? '' : styles.missing
      }`}
      style={{ '--fish-size': size } as CSSProperties}
      onClick={() => {
        playClick();
        onOpen();
      }}
    >
      <span className={styles.board} />
      <img
        src={imageUrl}
        alt=""
        draggable={false}
        decoding="async"
        className={styles.fish}
      />
      <BrassPlate isEmpty={!record}>
        <span className={styles.name}>{t(`fish.${speciesId}.name`)}</span>
        <span className={styles.weight}>
          {record
            ? `${formatWeight(record)} ${t('units.kg')}`
            : t('statistics.notCaught')}
        </span>
      </BrassPlate>
      {medal && <Medal medal={medal} className={styles.medal} />}
    </button>
  );
}
