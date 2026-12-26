import { useState } from 'react';

import { getSceneLight } from '@/game/engine/rendering/SceneLight';
import { TimeManager } from '@/game/managers/TimeManager';

import day from '@/assets/landing/hero_day.webp';
import dayLarge from '@/assets/landing/hero_day_large.webp';
import dayMobile from '@/assets/landing/hero_day_mobile.webp';
import night from '@/assets/landing/hero_night.webp';
import nightLarge from '@/assets/landing/hero_night_large.webp';
import nightMobile from '@/assets/landing/hero_night_mobile.webp';

import styles from './Shore.module.css';

const VIEWS = {
  day: { mobile: dayMobile, wide: day, large: dayLarge },
  night: { mobile: nightMobile, wide: night, large: nightLarge },
};

/** The view over the water, lit as it is in the game right now. */
export const Shore = () => {
  const [timeOfDay] = useState(() => TimeManager.getTimeOfDay());
  const { mobile, wide, large } =
    VIEWS[timeOfDay === 'night' ? 'night' : 'day'];
  const light = getSceneLight(timeOfDay, 'clear').map(Math.round);

  return (
    <div className={styles.shore} aria-hidden="true">
      <picture>
        <source media="(max-aspect-ratio: 3/4)" srcSet={mobile} />
        <img
          src={wide}
          srcSet={`${wide} 2048w, ${large} 2624w`}
          sizes="max(100vw, 151vh)"
          alt=""
          fetchPriority="high"
        />
      </picture>
      <span
        className={styles.light}
        style={{ background: `rgb(${light.join(' ')})` }}
      />
      <span className={styles.shade} />
    </div>
  );
};
