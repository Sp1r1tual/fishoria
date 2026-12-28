import { useEffect, useState } from 'react';

import type { GamePhaseType } from '@/common/types';

import { GameEvents } from '@/game/engine/GameEvents';

export type RudiLineType =
  | 'hello'
  | 'cast'
  | 'wait'
  | 'waitLure'
  | 'early'
  | 'bite'
  | 'hold'
  | 'dontTap'
  | 'ease'
  | 'resume'
  | 'late'
  | 'weak'
  | 'slack'
  | 'strain'
  | 'heavy'
  | 'praise';

/** Presses this short do not turn the reel, see `reelSpinUpSec`. */
const SHORT_PRESS_MS = 300;
const SHORT_PRESSES = 3;

const FULL_BAR = 0.92;
const CALM_BAR = 0.55;

/** What to tell somebody who has never landed a fish, by what they do. */
export function useRudi(isSpinning: boolean): RudiLineType {
  const [line, setLine] = useState<RudiLineType>('hello');

  useEffect(() => {
    let phase: GamePhaseType = 'idle';
    let pressedAt: number | null = null;
    let shortPresses = 0;

    const enterPhase = (next: GamePhaseType) => {
      const previous = phase;
      phase = next;

      if (next === 'waiting') {
        setLine(isSpinning ? 'waitLure' : 'wait');
      } else if (next === 'bite' && !isSpinning) {
        // On a spinning rod the strike is felt by the rod alone.
        setLine('bite');
      } else if (next === 'reeling') {
        shortPresses = 0;
        setLine('hold');
      } else if (next === 'broken') {
        setLine('strain');
      } else if (next === 'idle') {
        // What went wrong stays to be read until the next cast.
        if (previous === 'escaped' || previous === 'broken') return;
        if (previous === 'idle') return;
        setLine(previous === 'waiting' && !isSpinning ? 'early' : 'cast');
      }
    };

    const press = (isReeling: boolean) => {
      if (isReeling) {
        pressedAt ??= performance.now();
        return;
      }
      const isShort =
        pressedAt !== null && performance.now() - pressedAt < SHORT_PRESS_MS;
      pressedAt = null;
      if (phase !== 'reeling' || !isShort) return;
      shortPresses++;
      if (shortPresses >= SHORT_PRESSES) setLine('dontTap');
    };

    const feelTension = ({ value }: { value: number }) => {
      if (phase !== 'reeling') return;
      if (pressedAt !== null && value > FULL_BAR) setLine('ease');
      else if (value < CALM_BAR) {
        setLine((now) => (now === 'ease' ? 'resume' : now));
      }
    };

    const stops = [
      GameEvents.on('phase', enterPhase),
      GameEvents.on('escaped', setLine),
      GameEvents.on('playerReeling', press),
      GameEvents.on('tension', feelTension),
    ];
    return () => stops.forEach((stop) => stop());
  }, [isSpinning]);

  return line;
}
