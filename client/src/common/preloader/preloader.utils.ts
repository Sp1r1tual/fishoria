import type { IPreloadPlan } from '@/common/types';

import { TimeManager } from '@/game/managers/TimeManager';

import { LAKES } from '@/common/configs/game';

const WOOD_PATTERN_URL =
  'https://www.transparenttextures.com/patterns/wood-pattern.png';

/** The lakes are heavy: each one loads when the player looks at it. */
const SKIPPED_FOLDERS = /\/assets\/(global|landing|fish|intro|locations)\//;
const FIRST_SCREENS = /\/assets\/(ui\/|music\/click\.)/;

const getFirstLakeUrl = () =>
  LAKES[0].timeOfDayConfig[TimeManager.getTimeOfDay()].bgImageUrl;

export function discoverAssets(): IPreloadPlan {
  const pictures = import.meta.glob<string>(
    '/src/assets/**/*.{png,jpg,jpeg,svg,webp,gif}',
    { eager: true, query: '?url', import: 'default' },
  );
  const sounds = import.meta.glob<string>('/src/assets/**/*.{mp3,wav,ogg}', {
    eager: true,
    query: '?url',
    import: 'default',
  });

  const required = new Set<string>();
  const later = new Set([WOOD_PATTERN_URL, getFirstLakeUrl()]);

  for (const [path, url] of Object.entries({ ...sounds, ...pictures })) {
    const p = path.toLowerCase();
    // A small picture is in the code itself: there is nothing to load.
    if (SKIPPED_FOLDERS.test(p) || url.startsWith('data:')) continue;

    if (FIRST_SCREENS.test(p)) required.add(url);
    else later.add(url);
  }

  return { required: [...required], later: [...later] };
}

export async function runPool<T>(
  items: readonly T[],
  limit: number,
  task: (item: T, index: number) => Promise<void>,
  signal?: AbortSignal,
): Promise<void> {
  let next = 0;

  const worker = async () => {
    while (next < items.length && !signal?.aborted) {
      const index = next++;
      await task(items[index], index);
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, worker),
  );
}
