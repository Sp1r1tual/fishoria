import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useLingering } from '@/hooks/ui/useLingering';

import { getLakeById } from '@/common/configs/game';
import { TimeManager } from '@/game/managers/TimeManager';

import styles from './LakeLoader.module.css';

/** As long as the fading in the styles. */
const FADE_MS = 700;

interface ILakeLoaderProps {
  lakeId: string | null;
  isVisible: boolean;
}

/**
 * The way to the lake: its own view, blurred, that clears up into the scene.
 * The name comes only if the loading takes a while.
 */
export function LakeLoader({ lakeId, isVisible }: ILakeLoaderProps) {
  const { t } = useTranslation();
  const isShown = useLingering(isVisible, FADE_MS);
  const [timeOfDay] = useState(() => TimeManager.getTimeOfDay());

  if (!isShown) return null;

  const lake = lakeId ? getLakeById(lakeId) : undefined;
  const picture = lake?.timeOfDayConfig[timeOfDay].bgImageUrl;

  return (
    <div
      className={`${styles.loader} ${isVisible ? '' : styles.leaving}`}
      role="status"
      aria-label={isVisible ? t('common.loading') : undefined}
    >
      <div
        className={styles.view}
        style={picture ? { backgroundImage: `url(${picture})` } : undefined}
      />

      <div className={styles.details}>
        <img src="/images/main_loading.webp" alt="" className={styles.ring} />
        {lake && <h2 className={styles.name}>{t(`lakes.${lake.id}.name`)}</h2>}
      </div>
    </div>
  );
}
