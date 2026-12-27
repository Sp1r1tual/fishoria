import { Assets, ImageSource, Texture } from 'pixi.js';

/**
 * A decoded lake picture takes about 25 MB. A player who looked at all six
 * lakes held 300 MB of them: too much for a phone. So they are counted by the
 * scenes that show them and dropped when the last one is gone, and a small
 * screen gets them no bigger than it is: that is twice as fast to draw, too.
 */
interface IPicture {
  users: number;
  texture: Texture | null;
  loading: Promise<Texture> | null;
}

const pictures = new Map<string, IPicture>();

const RELEASE_DELAY_MS = 5000;

/** The smallest of the lake pictures: they are never made bigger. */
const PICTURE_SIZE = { width: 2624, height: 1744 };
const MAX_DENSITY = 3;

/** How bright every part of a picture is, 0–1. */
export interface ILightMap {
  columns: number;
  rows: number;
  values: Float32Array;
}

const LIGHT_MAP = { columns: 48, rows: 32 };
const lightMaps = new WeakMap<Texture, ILightMap>();

function createLightMap(picture: CanvasImageSource): ILightMap | null {
  const { columns, rows } = LIGHT_MAP;
  const canvas = document.createElement('canvas');
  canvas.width = columns;
  canvas.height = rows;
  const pen = canvas.getContext('2d', { willReadFrequently: true });
  if (!pen) return null;
  pen.imageSmoothingQuality = 'high';
  pen.drawImage(picture, 0, 0, columns, rows);
  const { data } = pen.getImageData(0, 0, columns, rows);
  const values = Float32Array.from(
    { length: columns * rows },
    (_, i) =>
      (0.299 * data[i * 4] +
        0.587 * data[i * 4 + 1] +
        0.114 * data[i * 4 + 2]) /
      255,
  );
  return { columns, rows, values };
}

export const getLightMap = (texture: Texture): ILightMap | null =>
  lightMaps.get(texture) ?? null;

/** Null if the screen is big enough for the whole picture. */
function getScreenSize(): { width: number; height: number } | null {
  const { width, height } = window.screen;
  const density = Math.min(window.devicePixelRatio || 1, MAX_DENSITY);
  const long = Math.round(Math.max(width, height) * density);
  const short = Math.round(Math.min(width, height) * density);
  if (!short || long >= PICTURE_SIZE.width) return null;
  return { width: long, height: Math.min(short, PICTURE_SIZE.height) };
}

async function loadTexture(url: string): Promise<Texture> {
  const size = getScreenSize();
  if (size && typeof createImageBitmap === 'function') {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`${response.status}`);
      const resource = await createImageBitmap(await response.blob(), {
        resizeWidth: size.width,
        resizeHeight: size.height,
        resizeQuality: 'high',
      });
      return new Texture({
        source: new ImageSource({
          resource,
          alphaMode: 'no-premultiply-alpha',
        }),
      });
    } catch (error) {
      console.warn('[background-textures] The whole picture is used:', error);
    }
  }
  return Assets.load<Texture>(url);
}

const getPicture = (url: string): IPicture => {
  const known = pictures.get(url);
  if (known) return known;
  const picture = { users: 0, texture: null, loading: null };
  pictures.set(url, picture);
  return picture;
};

function drop(url: string): void {
  const picture = pictures.get(url);
  if (!picture || picture.users > 0) return;
  pictures.delete(url);
  if (!picture.texture) return;
  if (Assets.cache.has(url)) Assets.unload(url).catch(() => {});
  else picture.texture.destroy(true);
}

export const getBackground = (url: string): Texture | null =>
  pictures.get(url)?.texture ?? null;

export function loadBackground(url: string): Promise<Texture> {
  const picture = getPicture(url);
  picture.loading ??= loadTexture(url).then(
    (texture) => {
      picture.texture = texture;
      const map = createLightMap(texture.source.resource);
      if (map) lightMaps.set(texture, map);
      // Everybody has left while it was loading.
      if (pictures.get(url) !== picture) texture.destroy(true);
      return texture;
    },
    (error) => {
      picture.loading = null;
      throw error;
    },
  );
  return picture.loading;
}

export function retainBackgrounds(urls: readonly string[]): void {
  for (const url of urls) getPicture(url).users++;
}

export function releaseBackgrounds(urls: readonly string[]): void {
  for (const url of urls) {
    const picture = pictures.get(url);
    if (picture) picture.users = Math.max(0, picture.users - 1);
  }
  setTimeout(() => urls.forEach(drop), RELEASE_DELAY_MS);
}
