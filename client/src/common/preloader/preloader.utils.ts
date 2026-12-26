import type { IPreloadPlan } from '@/common/types';

const WOOD_PATTERN_URL =
  'https://www.transparenttextures.com/patterns/wood-pattern.png';

const SKIPPED_FOLDERS = /\/assets\/(global|landing|fish|intro)\//;
const LAKES_FOLDER = '/assets/locations/';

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
    later: [WOOD_PATTERN_URL, ...lakesByDay, ...lakesOther],
  };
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
