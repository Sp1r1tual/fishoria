import { useEffect, useState, type ReactNode } from 'react';

import { GameEvents } from '@/game/engine/GameEvents';
import { TimeManager } from '@/game/managers/TimeManager';

import styles from './HUD.module.css';

const isNightNow = () => TimeManager.getTimeOfDay() === 'night';

/** At night the glass of the buttons is of another colour. */
export function HUDLayer({
  className,
  children,
}: {
  className: string;
  children: ReactNode;
}) {
  const [isNight, setIsNight] = useState(isNightNow);

  useEffect(
    () => GameEvents.on('timeUpdate', () => setIsNight(isNightNow())),
    [],
  );

  return (
    <div
      className={`${styles.hud} ${className} ${isNight ? styles['hud--night'] : ''}`}
    >
      {children}
    </div>
  );
}
