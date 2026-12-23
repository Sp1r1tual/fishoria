import { loadAsset } from './preloader.handler';
import { discoverAssets, runPool } from './preloader.utils';

const PARALLEL_REQUIRED = 6;
/** Few at a time: the game itself needs the connection by then. */
const PARALLEL_LATER = 2;

/**
 * Loads all that the menu needs, then goes on with the lakes by itself.
 *
 * @param onProgress whole percents, never going back
 */
export async function preloadGameAssets(
  onProgress: (percent: number) => void,
  signal?: AbortSignal,
): Promise<void> {
  const { required, later } = discoverAssets();
  const fractions = new Array<number>(required.length).fill(0);
  let shown = 0;

  await runPool(
    required,
    PARALLEL_REQUIRED,
    (url, index) =>
      loadAsset(
        url,
        (fraction) => {
          if (signal?.aborted) return;
          fractions[index] = fraction;
          const sum = fractions.reduce((acc, f) => acc + f, 0);
          // 100 means that everything is done, not almost done.
          const percent = Math.min(
            99,
            Math.floor((sum / required.length) * 100),
          );
          if (percent > shown) {
            shown = percent;
            onProgress(percent);
          }
        },
        signal,
      ),
    signal,
  );

  if (signal?.aborted) return;
  onProgress(100);

  void runPool(later, PARALLEL_LATER, (url) => loadAsset(url));
}
