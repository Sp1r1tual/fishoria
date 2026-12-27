import { useEffect } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { must, render, setUpPage } from './helpers';

const engine = vi.hoisted(() => ({
  loops: [] as {
    url: string;
    level: number;
    setLevel: (level: number) => void;
  }[],
}));

vi.mock('@/common/media/audio-engine', async (original) => ({
  ...(await original<object>()),
  playOneShot: vi.fn(),
  startAudioLoop: (url: string, level = 1) => {
    const loop = {
      url,
      level,
      stop: () => engine.loops.splice(engine.loops.indexOf(loop), 1),
      setRate: vi.fn(),
      setLevel: (next: number) => {
        loop.level = next;
      },
    };
    engine.loops.push(loop);
    return loop;
  },
}));

vi.mock('@/hooks/core/useAppStore', () => ({
  useAppSelector: (pick: (state: object) => unknown) =>
    pick({ settings: { ambientEnabled: false }, game: { weather: 'clear' } }),
}));

const { useGameAudio } = await import('@/hooks/audio/useGameAudio');

type AudioType = ReturnType<typeof useGameAudio>;

let audio: AudioType;

function Reel() {
  const game = useGameAudio();
  useEffect(() => {
    audio = game;
  });
  return null;
}

const levelOf = (name: 'winding' | 'unwinding') =>
  must(engine.loops.find(({ url }) => url.includes(`reel_${name}`))).level;

const start = (phase: 'waiting' | 'reeling') => {
  render(<Reel />);
  audio.onPhaseChange(phase);
  audio.onReelingState(true);
};

describe('the reel in a fight', () => {
  setUpPage();

  beforeEach(() => {
    vi.useFakeTimers();
    return () => vi.useRealTimers();
  });

  it('is louder with a fish on than on a retrieve', () => {
    start('waiting');
    const retrieve = levelOf('winding');
    audio.onReelingState(false);
    start('reeling');
    expect(levelOf('winding')).toBeGreaterThan(retrieve);
  });

  it('grows with the tension', () => {
    start('reeling');
    audio.onTensionChange(0.1, false);
    const calm = levelOf('winding');
    audio.onTensionChange(0.9, false);
    expect(levelOf('winding')).toBeGreaterThan(calm);
  });

  it('gives way to a fish that takes line', () => {
    start('reeling');
    audio.onTensionChange(0.9, false, false, 0, true);
    vi.advanceTimersByTime(100);
    audio.onTensionChange(0.9, false, false, 0, true);
    expect(levelOf('unwinding')).toBeGreaterThan(levelOf('winding'));
  });
});
