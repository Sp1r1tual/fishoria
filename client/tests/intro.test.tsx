import { act } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { discoverAssets } from '@/common/preloader/preloader.utils';
import { StudioIntro } from '@/components/StudioIntro/StudioIntro';
import { loadIntroStage } from '@/components/StudioIntro/intro-stage';
import { TitleScreen } from '@/components/UI/Preloader/TitleScreen';

import { render, setUpPage } from './helpers';

vi.mock('@/components/StudioIntro/intro-stage', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  loadIntroStage: vi.fn(),
}));

vi.mock('@/common/media/audio-engine', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  loadAudioBuffer: () => Promise.reject(new Error('no sound here')),
}));

/** React shows the changes only after `act`, so each look gets its own. */
const until = (check: () => void) =>
  vi.waitFor(async () => {
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    check();
  }, 15_000);

const findSkip = () =>
  document.querySelector<HTMLButtonElement>(
    'button[aria-label="Пропустити заставку"]',
  );

describe('studio intro', () => {
  setUpPage();

  const calls: string[] = [];
  const intro = (isPlaying: boolean) => (
    <StudioIntro
      isPlaying={isPlaying}
      onLeaving={() => calls.push('leaving')}
      onFinish={() => calls.push('finish')}
    />
  );

  beforeEach(() => {
    calls.length = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response()),
    );
  });

  it('does not make the loader wait for its files', () => {
    const { required, later } = discoverAssets();
    const all = [...required, ...later];
    expect(all.filter((url) => url.includes('/intro/'))).toEqual([]);
  });

  it('lets the player in at once when it cannot play', async () => {
    vi.mocked(loadIntroStage).mockResolvedValue(null);
    render(intro(false));
    render(intro(true));
    await until(() => expect(calls).toHaveLength(2));
    expect(calls).toEqual(['leaving', 'finish']);
  });

  it('plays without sound and opens the menu before it fades out', async () => {
    const draw = vi.fn();
    const dispose = vi.fn();
    vi.mocked(loadIntroStage).mockResolvedValue({ draw, dispose });

    render(intro(false));
    expect(findSkip()).toBeNull();

    render(intro(true));
    await until(() => expect(findSkip()).not.toBeNull());
    await until(() => expect(draw).toHaveBeenCalled());
    expect(calls).toEqual([]);

    act(() => findSkip()?.click());
    await until(() => expect(calls).toEqual(['leaving']));
    await until(() => expect(calls).toEqual(['leaving', 'finish']));

    render(null);
    await vi.waitFor(() => expect(dispose).toHaveBeenCalled());
  });
});

describe('title screen', () => {
  setUpPage();

  it('comes with the button instead of the loader, and starts once', () => {
    const onStart = vi.fn();
    const title = (isEntering: boolean) => (
      <TitleScreen isEntering={isEntering} onStart={onStart} />
    );

    render(title(false));
    expect(document.querySelector('h1')?.textContent).toBe(
      'Fishoria Симулятор риболовлі',
    );
    act(() => document.querySelector('button')?.click());
    expect(onStart).toHaveBeenCalledTimes(1);

    render(title(true));
    expect(document.querySelector('button')).toBeNull();
  });
});
