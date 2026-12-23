import { isSafari } from '@/common/utils/device.util';

/** A file that sends nothing for this long is left alone. */
const STALL_MS = 15000;

const AUDIO_FILE = /\.(mp3|wav|ogg)(\?.*)?$/i;

/** Keeps the pictures in memory, so that they appear at once. */
const pictures = new Set<HTMLImageElement>();

function keepPicture(url: string): void {
  const img = new Image();
  img.src = url;
  pictures.add(img);
}

/**
 * Brings a file into the browser's cache. Never fails: a missing picture must
 * not close the entrance, the browser asks for it again where it is shown.
 *
 * @param onFraction how much of the file is here, 0..1
 */
export async function loadAsset(
  url: string,
  onFraction?: (fraction: number) => void,
  signal?: AbortSignal,
): Promise<void> {
  if (signal?.aborted) return;

  const isAudio = AUDIO_FILE.test(url);
  const isExternal = new URL(url, location.href).origin !== location.origin;

  const request = new AbortController();
  const abort = () => request.abort();
  signal?.addEventListener('abort', abort);

  let stallTimer: ReturnType<typeof setTimeout> | undefined;
  const stillAlive = () => {
    clearTimeout(stallTimer);
    stallTimer = setTimeout(abort, STALL_MS);
  };

  try {
    stillAlive();

    if (!isExternal) {
      const response = await fetch(url, { signal: request.signal });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      stillAlive();

      const total = Number(response.headers.get('content-length')) || 0;
      // Safari caches a picture only when it is read in one piece.
      const reader =
        isSafari && !isAudio ? undefined : response.body?.getReader();

      if (!reader) {
        await response.blob();
      } else {
        let loaded = 0;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          stillAlive();
          loaded += value.length;
          if (total > 0) onFraction?.(Math.min(loaded / total, 1));
        }
      }
    }

    if (!isAudio) keepPicture(url);
  } catch (error) {
    if (!signal?.aborted) console.warn(`Preloader: ${url} skipped`, error);
  } finally {
    clearTimeout(stallTimer);
    signal?.removeEventListener('abort', abort);
  }

  if (!signal?.aborted) onFraction?.(1);
}
