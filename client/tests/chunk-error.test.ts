import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  isChunkLoadError,
  reloadForNewVersion,
} from '@/common/utils/chunk-error.util';

describe('isChunkLoadError', () => {
  it.each([
    'Failed to fetch dynamically imported module: https://x/a.js',
    'error loading dynamically imported module: https://x/a.js',
    'Importing a module script failed.',
    "'text/html' is not a valid JavaScript MIME type.",
    'Loading chunk 7 failed.',
  ])('recognises "%s"', (message) => {
    expect(isChunkLoadError(message)).toBe(true);
  });

  it('leaves other errors alone', () => {
    expect(isChunkLoadError('x is not a function')).toBe(false);
  });
});

describe('reloadForNewVersion', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => vi.useRealTimers());

  it('reloads once, not in a loop', () => {
    const reload = vi
      .spyOn(window.location, 'reload')
      .mockImplementation(() => undefined);

    expect(reloadForNewVersion()).toBe(true);
    expect(reloadForNewVersion()).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(60_000);
    expect(reloadForNewVersion()).toBe(true);
  });
});
