import type { IPreloadPlan } from '@/common/types';

const WOOD_PATTERN_URL =
  'https://www.transparenttextures.com/patterns/wood-pattern.png';

/** The intro loads its files itself, and only when it is going to play. */
const SKIPPED_FOLDERS = /\/assets\/(global|landing|fish|intro)\//;
const LAKES_FOLDER = '/assets/locations/';

/**
 * The lake pictures are almost half of all the bytes and the menu does not
 * need them: a lake has its own loading screen. So they do not hold the
 * player at the entrance.
 */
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
  // By day first: these are on the cards of the lake list.
  const lakesByDay = new Set<string>();
  const lakesOther = new Set<string>();

  for (const [path, url] of Object.entries({ ...pictures, ...sounds })) {
    const p = path.toLowerCase();
    if (SKIPPED_FOLDERS.test(p)) continue;

    if (!p.includes(LAKES_FOLDER)) required.add(url);
    else if (p.includes('_day.')) lakesByDay.add(url);
    else lakesOther.add(url);
  }

  return {
    required: [...required],
    // Someone else's server: it must never keep the player waiting.
    later: [WOOD_PATTERN_URL, ...lakesByDay, ...lakesOther],
  };
}

/** Runs the task for every item, at most `limit` of them at a time. */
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
