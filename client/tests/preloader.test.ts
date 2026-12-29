import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { preloadGameAssets } from '@/common/preloader/preloadGameAssets';
import { discoverAssets, runPool } from '@/common/preloader/preloader.utils';

const wait = () => new Promise((resolve) => setTimeout(resolve, 0));

const respond = () =>
  new Response(
    new ReadableStream({
      async start(controller) {
        controller.enqueue(new Uint8Array(50));
        await wait();
        controller.enqueue(new Uint8Array(50));
        controller.close();
      },
    }),
    { headers: { 'content-length': '100' } },
  );

/**
 * The rest goes on loading after the player is let in. Without the wait it
 * would outlive the page of the tests and fail there.
 */
const finishLater = async () => {
  const { required, later } = discoverAssets();
  await vi.waitFor(
    () => expect(fetch).toHaveBeenCalledTimes(required.length + later.length),
    { timeout: 15_000 },
  );
  // The last files have only been asked for.
  for (let i = 0; i < 5; i++) await wait();
};

describe('preloader', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('holds the player only for the first screens', () => {
    const { required, later } = discoverAssets();
    expect(required.length).toBeGreaterThan(20);
    expect(required.every((url) => /\/(ui|music)\//.test(url))).toBe(true);
    expect(later.some((url) => url.includes('/gear/'))).toBe(true);
    expect(later.some((url) => url.endsWith('.mp3'))).toBe(true);
  });

  it('loads only the first lake ahead', () => {
    const { required, later } = discoverAssets();
    const lakes = [...required, ...later].filter((url) =>
      url.includes('/locations/'),
    );
    expect(lakes).toHaveLength(1);
    expect(lakes[0]).toContain('forest_lake');
  });

  it('only moves forward and ends at 100', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => respond()),
    );
    const steps: number[] = [];
    await preloadGameAssets((percent) => steps.push(percent));

    expect(steps.at(-1)).toBe(100);
    expect(steps.filter((p) => p === 100)).toHaveLength(1);
    expect(steps).toEqual([...new Set(steps)].sort((a, b) => a - b));
    await finishLater();
  });

  it('lets the player in when files are missing', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      }),
    );
    const onProgress = vi.fn();
    await preloadGameAssets(onProgress);
    expect(onProgress).toHaveBeenLastCalledWith(100);
    await finishLater();
  });

  it('says nothing after it is stopped', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => respond()),
    );
    const controller = new AbortController();
    const onProgress = vi.fn();
    const loading = preloadGameAssets(onProgress, controller.signal);
    controller.abort();
    await loading;
    expect(onProgress).not.toHaveBeenCalled();
  });

  it('runs no more tasks at a time than allowed', async () => {
    let running = 0;
    let most = 0;
    const done: number[] = [];
    await runPool([1, 2, 3, 4, 5, 6, 7], 3, async (item) => {
      most = Math.max(most, ++running);
      await wait();
      running--;
      done.push(item);
    });
    expect(most).toBe(3);
    expect(done).toHaveLength(7);
  });
});
