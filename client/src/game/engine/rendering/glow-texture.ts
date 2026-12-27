import { BufferImageSource, Texture } from 'pixi.js';

const SIZE = 64;

/**
 * A small lamp with its halo. It has light and no opacity, so it is added to
 * what is behind it, and needs no blend mode of its own.
 */
export function createGlowTexture([red, green, blue]: readonly [
  number,
  number,
  number,
]): Texture {
  const pixels = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const away = Math.hypot(x + 0.5 - SIZE / 2, y + 0.5 - SIZE / 2);
      const share = Math.min(1, away / (SIZE / 2));
      const halo = Math.exp(-share * share * 9) * (1 - share);
      const core = Math.max(0, 1 - share / 0.17) ** 0.5;
      const at = (y * SIZE + x) * 4;
      [red, green, blue].forEach((channel, i) => {
        pixels[at + i] = Math.min(255, channel * halo + 255 * core);
      });
    }
  }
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
