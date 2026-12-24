import { useEffect, useRef } from 'react';

import { TimeManager } from '@/game/managers/TimeManager';
import { GameEvents } from '@/game/engine/GameEvents';

import clockIcon from '@/assets/ui/clock.webp';

import styles from './GameClock.module.css';

interface IGameClockProps {
  className?: string;
  iconClassName?: string;
}

export function GameClock({
  className = '',
  iconClassName = '',
}: IGameClockProps) {
  const timeTextRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const update = () => {
      if (!timeTextRef.current) return;
      // Hours and minutes of the ISO form: the same width in every language.
      timeTextRef.current.innerText = TimeManager.getTime('game')
        .toISOString()
        .slice(11, 16);
    };

    update();

    const interval = setInterval(update, 1000);
    const unbind = GameEvents.on('timeUpdate', update);

    return () => {
      clearInterval(interval);
      unbind();
    };
  }, []);

  return (
    <div className={`${styles.clock} ${className}`}>
      <img
        src={clockIcon}
        alt=""
        className={`${styles.clock__icon} ${iconClassName}`}
      />
      <span ref={timeTextRef} className={styles.clock__text}></span>
    </div>
  );
}
