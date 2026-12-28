import { BufferImageSource, Texture } from 'pixi.js';

const SIZE = 128;
/** The middle of the picture is empty and may be stretched. */
export const FRAME_CORNER = 60;
const EDGE_ALPHA = 0.5;

const getShare = (place: number): number => {
  const away = Math.min(place, SIZE - 1 - place) / FRAME_CORNER;
  return EDGE_ALPHA * Math.max(0, 1 - away) ** 2;
};

/**
 * A soft glow along the edges, for a nine-slice sprite. A blur filter would
 * cost as much as the rest of the frame, and its shader is built at the first
 * bite: just when the player has to be in time.
 */
export function createFrameTexture(
  color: readonly [number, number, number],
): Texture {
  const shares = Array.from({ length: SIZE }, (_, i) => getShare(i));
  const pixels = new Uint8Array(SIZE * SIZE * 4);
  shares.forEach((down, y) =>
    shares.forEach((across, x) => {
      const alpha = 1 - (1 - across) * (1 - down);
      pixels.set(
        [...color, 255].map((channel) => Math.round(channel * alpha)),
        (y * SIZE + x) * 4,
      );
    }),
  );
  return new Texture({
    source: new BufferImageSource({
      resource: pixels,
      width: SIZE,
      height: SIZE,
      format: 'rgba8unorm',
      alphaMode: 'premultiplied-alpha',
    }),
  });
}
