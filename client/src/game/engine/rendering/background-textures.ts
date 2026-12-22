import { Assets } from 'pixi.js';

/**
 * A decoded lake picture takes about 25 MB. Pixi keeps every loaded one, so
 * a player who looked at all six lakes held 300 MB of them: too much for a
 * phone. They are counted by the scenes that show them and dropped when the
 * last one is gone.
 */
const users = new Map<string, number>();

/** Leaving a lake and coming straight back does not load it again. */
const RELEASE_DELAY_MS = 5000;

export function retainBackgrounds(urls: readonly string[]): void {
  for (const url of urls) users.set(url, (users.get(url) ?? 0) + 1);
}

export function releaseBackgrounds(urls: readonly string[]): void {
  for (const url of urls) {
    users.set(url, Math.max(0, (users.get(url) ?? 0) - 1));
  }
  setTimeout(() => {
    for (const url of urls) {
      if (users.get(url)) continue;
      users.delete(url);
      if (Assets.cache.has(url)) Assets.unload(url).catch(() => {});
    }
  }, RELEASE_DELAY_MS);
}
