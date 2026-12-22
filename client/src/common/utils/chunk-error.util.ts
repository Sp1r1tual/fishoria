const RELOADED_AT_KEY = 'chunkReloadedAt';
const RELOAD_INTERVAL_MS = 60_000;

/** Every browser words it differently. */
const CHUNK_ERROR_PATTERNS = [
  'failed to fetch dynamically imported module', // Chrome
  'error loading dynamically imported module', // Firefox
  'importing a module script failed', // Safari
  'is not a valid javascript mime type',
];

/** A part of the app is gone from the server, usually after a new deploy. */
export const isChunkLoadError = (message: string): boolean => {
  const text = message.toLowerCase();
  return (
    CHUNK_ERROR_PATTERNS.some((pattern) => text.includes(pattern)) ||
    (text.includes('loading chunk') && text.includes('failed'))
  );
};

/**
 * Reloads the page to get the new version. Returns false if it has just done
 * so: the file is still missing then, and another reload would only loop.
 */
export const reloadForNewVersion = (): boolean => {
  const reloadedAt = Number(sessionStorage.getItem(RELOADED_AT_KEY)) || 0;
  if (Date.now() - reloadedAt < RELOAD_INTERVAL_MS) return false;

  sessionStorage.setItem(RELOADED_AT_KEY, Date.now().toString());
  console.warn('Chunk load error. Reloading to get the latest version...');
  window.location.reload();
  return true;
};
