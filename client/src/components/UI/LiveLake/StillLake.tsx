import { useEffect, useReducer } from 'react';

import type { ILakeConfig, WeatherType } from '@/common/types';

import { useAppSelector } from '@/hooks/core/useAppStore';

import { GameEvents } from '@/game/engine/GameEvents';
import { getSceneLook } from '@/game/engine/rendering/SceneLight';
import { TimeManager } from '@/game/managers/TimeManager';

import styles from './StillLake.module.css';

interface IStillLakeProps {
  lake: ILakeConfig;
  /** The living scene is over it: nobody sees what changes. */
  isCovered?: boolean;
  className?: string;
}

/** How thick the low clouds are: overhead, over the shore, over the water. */
const CLOUDS: Record<WeatherType, readonly number[]> = {
  clear: [0, 0, 0],
  cloudy: [0.3, 0.1, 0],
  rain: [0.62, 0.3, 0.04],
};

const toCss = (light: readonly number[], opacity = 1): string =>
  `rgb(${light.map((channel) => Math.round(channel * 255)).join(' ')} / ${opacity})`;

/** Lit as the scene that comes over it, or the change would be seen. */
export function StillLake({
  lake,
  isCovered = false,
  className = '',
}: IStillLakeProps) {
  const weather = useAppSelector((s) => s.game.weather);
  const [, refresh] = useReducer((count: number) => count + 1, 0);
  useEffect(
    () => (isCovered ? undefined : GameEvents.on('timeUpdate', refresh)),
    [isCovered],
  );

  const now = TimeManager.getTime();
  const { bgImageUrl, thumbnailUrl } =
    lake.timeOfDayConfig[TimeManager.getTimeOfDay()];
  const { zenith, horizon, land, haze } = getSceneLook(
    now.getUTCHours() + now.getUTCMinutes() / 60,
    weather,
  );
  const { sky, waterBoundaryY } = lake.environment;
  const skyEnd = Math.round(Math.max(...sky.skyline) * 100);
  const light = `linear-gradient(${[
    toCss(zenith),
    `${toCss(horizon)} ${skyEnd}%`,
    `${toCss(land)} ${skyEnd + 4}%`,
    `${toCss(land)} ${100 - skyEnd}%`,
    toCss(horizon),
  ].join(', ')})`;
  const [overhead, far, near] = CLOUDS[weather];
  const clouds = `linear-gradient(${[
    toCss(haze, overhead),
    `${toCss(haze, far)} ${Math.round(waterBoundaryY * 100)}%`,
    toCss(haze, near),
  ].join(', ')})`;

  return (
    <div
      className={`${styles.still} ${styles[weather]} ${className}`}
      style={{ backgroundImage: `url(${thumbnailUrl})` }}
    >
      <img src={bgImageUrl} alt="" />
      <span className={styles.light} style={{ background: light }} />
      {weather !== 'clear' && <span style={{ background: clouds }} />}
    </div>
  );
}
