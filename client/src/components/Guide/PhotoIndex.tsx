import { useRef } from 'react';
import { useTranslation } from 'react-i18next';

import type { IFishSpeciesConfig, ILakeConfig } from '@/common/types';

import { useCenteredItem } from '@/hooks/ui/useCenteredItem';

import styles from './Guide.module.css';

interface IPhotoIndexProps {
  lake?: ILakeConfig;
  fishList: IFishSpeciesConfig[];
  chosenId: string;
  records: Record<string, number>;
  onChoose: (id: string) => void;
}

export function PhotoIndex({
  lake,
  fishList,
  chosenId,
  records,
  onChoose,
}: IPhotoIndexProps) {
  const { t } = useTranslation();
  const rowRef = useRef<HTMLDivElement>(null);
  useCenteredItem(rowRef, chosenId);

  return (
    <div className={`${styles.page} ${styles.page_index}`}>
      {lake && (
        <figure className={styles.lake}>
          <div className={styles.print}>
            <img
              src={lake.timeOfDayConfig.day.thumbnailUrl}
              alt=""
              draggable={false}
            />
          </div>
          <figcaption>
            <b>{t(`lakes.${lake.id}.name`)}</b>
            {t(`lakes.${lake.id}.description`)}
          </figcaption>
        </figure>
      )}
      <div
        ref={rowRef}
        className={`${styles.photos} ${
          fishList.length < 10 ? styles.photos_big : ''
        }`}
        data-no-swipe
      >
        {fishList.map(({ id, imageUrl }) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === chosenId}
            className={styles.photo}
            onClick={() => onChoose(id)}
          >
            <img src={imageUrl} alt="" loading="lazy" draggable={false} />
            <span>{t(`fish.${id}.name`)}</span>
            {records[id] > 0 && (
              <i className={styles.caught} title={t('statistics.count')}>
                ✓
              </i>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
