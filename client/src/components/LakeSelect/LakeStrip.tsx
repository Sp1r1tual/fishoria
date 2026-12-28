import { useRef } from 'react';
import { useTranslation } from 'react-i18next';

import type { ILakeConfig } from '@/common/types';

import { useClickSound } from '@/hooks/audio/useSoundEffect';
import { useCenteredItem } from '@/hooks/ui/useCenteredItem';

import { LockIcon } from '../UI/icons/LockIcon';

import styles from './LakeStrip.module.css';

interface ILakeStripProps {
  lakes: { lake: ILakeConfig; isLocked: boolean }[];
  chosenId: string;
  onChoose: (lakeId: string) => void;
}

export function LakeStrip({ lakes, chosenId, onChoose }: ILakeStripProps) {
  const { t } = useTranslation();
  const playClick = useClickSound();
  const rowRef = useRef<HTMLDivElement>(null);

  useCenteredItem(rowRef, chosenId);

  return (
    <div
      ref={rowRef}
      className={styles.strip}
      role="group"
      data-no-swipe
      aria-label={t('lakeSelect.title')}
    >
      {lakes.map(({ lake, isLocked }) => (
        <button
          key={lake.id}
          id={`lake-${lake.id}`}
          type="button"
          className={`${styles.card} ${isLocked ? styles.locked : ''}`}
          aria-pressed={lake.id === chosenId}
          onClick={() => {
            playClick();
            onChoose(lake.id);
          }}
        >
          <img src={lake.timeOfDayConfig.day.thumbnailUrl} alt="" />
          {isLocked && (
            <span className={styles.lock}>
              <LockIcon />
              {t('mainMenu.level', { level: lake.unlockLevel })}
            </span>
          )}
          <span className={styles.name}>{t(`lakes.${lake.id}.name`)}</span>
        </button>
      ))}
    </div>
  );
}
