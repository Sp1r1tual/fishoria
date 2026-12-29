import { BufferImageSource, Texture, type TextureSourceOptions } from 'pixi.js';

/** A square picture that was counted, not loaded: four bytes a pixel. */
export const createPixelTexture = (
  pixels: Uint8Array | Uint8ClampedArray,
  size: number,
  options: TextureSourceOptions = {},
): Texture =>
  new Texture({
    source: new BufferImageSource({
      resource: pixels,
      width: size,
      height: size,
      format: 'rgba8unorm',
      alphaMode: 'premultiplied-alpha',
      ...options,
    }),
  });
