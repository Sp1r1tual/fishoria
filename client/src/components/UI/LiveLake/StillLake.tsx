import type { ILakeConfig } from '@/common/types';

import { useAppSelector } from '@/hooks/core/useAppStore';

import { getSceneLight } from '@/game/engine/rendering/SceneLight';
import { TimeManager } from '@/game/managers/TimeManager';

import styles from './StillLake.module.css';

interface IStillLakeProps {
  lake: ILakeConfig;
  className?: string;
}

/** Lit as the scene that comes over it, or the change would be seen. */
export function StillLake({ lake, className = '' }: IStillLakeProps) {
  const weather = useAppSelector((s) => s.game.weather);
  const timeOfDay = TimeManager.getTimeOfDay();
  const { bgImageUrl, thumbnailUrl } = lake.timeOfDayConfig[timeOfDay];
  const light = getSceneLight(timeOfDay, weather).map(Math.round);

  return (
    <div
      className={`${styles.still} ${
        weather === 'clear' ? '' : styles.grey
      } ${className}`}
      style={{ backgroundImage: `url(${thumbnailUrl})` }}
    >
      <img src={bgImageUrl} alt="" />
      <span style={{ background: `rgb(${light.join(' ')})` }} />
    </div>
  );
}
