import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import type { IFishSpeciesConfig, ILakeConfig } from '@/common/types';

import { useCenteredItem } from '@/hooks/ui/useCenteredItem';

import styles from './Guide.module.css';

const EDGE_PX = 14;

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
  const listRef = useRef<HTMLDivElement>(null);
  useCenteredItem(rowRef, chosenId);

  // The arrows of the other page may choose a photo that is out of sight.
  useEffect(() => {
    const list = listRef.current;
    const photo = list?.querySelector('[aria-pressed="true"]');
    if (!list || !photo) return;
    const box = list.getBoundingClientRect();
    const { top, bottom } = photo.getBoundingClientRect();
    const past = Math.max(bottom - box.bottom, 0) || Math.min(top - box.top, 0);
    if (past !== 0) {
      list.scrollBy?.({
        top: past + Math.sign(past) * EDGE_PX,
        behavior: 'smooth',
      });
    }
  }, [chosenId]);

  return (
    <div className={`${styles.page} ${styles.page_index}`}>
      <div ref={listRef} className={`${styles.list} fade-in`}>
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
    </div>
  );
}
