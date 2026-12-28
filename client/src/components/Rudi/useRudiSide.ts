import { useEffect, useState } from 'react';

import type { GamePhaseType } from '@/common/types';

import { GameEvents } from '@/game/engine/GameEvents';
import type { LakeScene } from '@/game/engine/scenes/LakeScene';

import { chooseSide, type IBox, type SideType } from './rudi-place';

const LOOK_EVERY_MS = 250;
/** The same as the transition of `.coach`. */
const LEAVE_MS = 200;
/** He does not run to and fro. */
const STAY_MS = 2500;

/** An open chat lies over the lake, and over Rudi too. */
const PANELS = '[role="log"]';

const getBox = (element: Element, origin: DOMRect): IBox => {
  const { left, top, right, bottom } = element.getBoundingClientRect();
  return {
    left: left - origin.left,
    top: top - origin.top,
    right: right - origin.left,
    bottom: bottom - origin.top,
  };
};

/** The side of the screen where Rudi covers neither the float nor the rod. */
export function useRudiSide(
  coachRef: React.RefObject<HTMLElement | null>,
  sceneRef: React.RefObject<LakeScene | null>,
) {
  const [side, setSide] = useState<SideType>('right');
  const [isLeaving, setIsLeaving] = useState(false);

  useEffect(() => {
    let phase: GamePhaseType = 'idle';
    let current: SideType = 'right';
    let restsUntil = 0;
    let leaving: ReturnType<typeof setTimeout> | undefined;

    const look = () => {
      const coach = coachRef.current;
      const lake = coach?.parentElement;
      // At a bite everybody looks at the float: not a time to move.
      if (!coach || !lake || leaving || phase === 'bite') return;
      if (performance.now() < restsUntil) return;

      const origin = lake.getBoundingClientRect();
      const next = chooseSide(current, {
        boxes: [...coach.children].map((child) => getBox(child, origin)),
        width: origin.width,
        tackle: sceneRef.current?.getTacklePlace() ?? null,
        panels: [...document.querySelectorAll(PANELS)].map((panel) =>
          getBox(panel, origin),
        ),
        isFight: phase === 'reeling',
      });
      if (next === current) return;

      current = next;
      setIsLeaving(true);
      leaving = setTimeout(() => {
        leaving = undefined;
        restsUntil = performance.now() + STAY_MS;
        setSide(next);
        setIsLeaving(false);
      }, LEAVE_MS);
    };

    const stopPhase = GameEvents.on('phase', (next) => {
      // A new cast is a new place of the float.
      if (next === 'waiting') restsUntil = 0;
      phase = next;
    });
    const looking = setInterval(look, LOOK_EVERY_MS);
    return () => {
      stopPhase();
      clearInterval(looking);
      clearTimeout(leaving);
    };
  }, [coachRef, sceneRef]);

  return { side, isLeaving };
}
