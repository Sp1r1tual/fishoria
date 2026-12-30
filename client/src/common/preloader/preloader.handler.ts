import { isSafari } from '@/common/utils/device.util';

const STALL_MS = 15000;

const AUDIO_FILE = /\.(mp3|wav|ogg)(\?.*)?$/i;

const pictures = new Set<HTMLImageElement>();

function keepPicture(url: string): void {
  const img = new Image();
  img.src = url;
  pictures.add(img);
}

/** The fraction is not known when the server does not tell the size. */
async function readInParts(
  response: Response,
  onPart: (fraction: number | null) => void,
): Promise<void> {
  const total = Number(response.headers.get('content-length')) || 0;
  const reader = response.body?.getReader();
  if (!reader) {
    await response.blob();
    return;
  }

  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return;
    loaded += value.length;
    onPart(total > 0 ? Math.min(loaded / total, 1) : null);
  }
}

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

      // Safari caches a picture only when it is read in one piece.
      if (isSafari && !isAudio) await response.blob();
      else {
        await readInParts(response, (fraction) => {
          stillAlive();
          if (fraction !== null) onFraction?.(fraction);
        });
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
