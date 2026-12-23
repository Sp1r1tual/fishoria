import { Rectangle, Texture } from 'pixi.js';

type RgbType = [number, number, number];

const toRgb = (color: number): RgbType => [
  (color >> 16) & 0xff,
  (color >> 8) & 0xff,
  color & 0xff,
];

/** Colour for a canvas: `light` below 1 darkens it, above 1 whitens it. */
export const paint = (color: number, light = 1, alpha = 1): string => {
  const [r, g, b] = toRgb(color).map((channel) =>
    Math.round(
      light <= 1
        ? channel * light
        : channel + (255 - channel) * Math.min(1, light - 1),
    ),
  );
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

export const smoothstep = (from: number, to: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** Value of a line drawn through evenly spaced points, `t` 0–1. */
export const sample = (points: readonly number[], t: number): number => {
  const at = Math.max(0, Math.min(1, t)) * (points.length - 1);
  const i = Math.min(points.length - 2, Math.floor(at));
  return points[i] + (points[i + 1] - points[i]) * (at - i);
};

/** A picture painted once, larger than it is drawn: sharp on any screen. */
export function paintTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not get 2d context');

  draw(ctx);
  return Texture.from({ resource: canvas, autoGenerateMipmaps: true });
}

/**
 * Pictures of one creature in different poses, painted once on one canvas.
 */
export function createSpriteSheet(
  { cell, columns, frames }: { cell: number; columns: number; frames: number },
  drawFrame: (ctx: CanvasRenderingContext2D, frame: number) => void,
): Texture[] {
  const places = Array.from({ length: frames }, (_, frame) => ({
    x: (frame % columns) * cell,
    y: Math.floor(frame / columns) * cell,
  }));
  const { source } = paintTexture(
    cell * columns,
    cell * Math.ceil(frames / columns),
    (ctx) =>
      places.forEach(({ x, y }, frame) => {
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, cell, cell);
        ctx.clip();
        ctx.translate(x, y);
        drawFrame(ctx, frame);
        ctx.restore();
      }),
  );
  return places.map(
    ({ x, y }) =>
      new Texture({ source, frame: new Rectangle(x, y, cell, cell) }),
  );
}

export const destroySpriteSheet = (textures: Texture[]): void =>
  textures.forEach((texture, i) => texture.destroy(i === textures.length - 1));
