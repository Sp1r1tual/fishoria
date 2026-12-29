import { useEffect, useRef } from 'react';

import { GameEvents } from '@/game/engine/GameEvents';

/** Calls it at once, every second and whenever the game time is changed. */
export function useClockTick(update: () => void, isActive = true) {
  const updateRef = useRef(update);
  useEffect(() => {
    updateRef.current = update;
  });

  useEffect(() => {
    if (!isActive) return;
    const tick = () => updateRef.current();
    tick();
    const timer = setInterval(tick, 1000);
    const unbind = GameEvents.on('timeUpdate', tick);
    return () => {
      clearInterval(timer);
      unbind();
    };
  }, [isActive]);
}
