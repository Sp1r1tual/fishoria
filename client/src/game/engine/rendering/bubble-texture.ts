import type { Texture } from 'pixi.js';

import { paintTexture } from './sprite-sheet';

const SIZE = 96;
const RADIUS = 38;
const CENTER = { x: SIZE / 2, y: 60 };
const FOOT = 0.4;
const DOME = 0.92;

export const BUBBLE_PICTURE_SIZE = SIZE / RADIUS;
export const BUBBLE_ANCHOR = { x: CENTER.x / SIZE, y: CENTER.y / SIZE };

const white = (alpha: number): string => `rgba(255, 255, 255, ${alpha})`;
const deep = (alpha: number): string => `rgba(8, 26, 34, ${alpha})`;

function traceDome(ctx: CanvasRenderingContext2D, share: number): void {
  const r = RADIUS * share;
  ctx.beginPath();
  ctx.ellipse(CENTER.x, CENTER.y, r, r * DOME, 0, Math.PI, 0);
  ctx.ellipse(CENTER.x, CENTER.y, r, r * FOOT, 0, 0, Math.PI);
  ctx.closePath();
}

/**
 * A piece of an oval with soft edges, angles in shares of PI. Safari has no
 * blur for a canvas, so it is made of strokes, each thinner than the last.
 */
function paintArc(
  ctx: CanvasRenderingContext2D,
  color: (alpha: number) => string,
  [rx, ry, dy]: readonly [number, number, number],
  [from, to]: readonly [number, number],
  { width, alpha }: { width: number; alpha: number },
): void {
  const steps = 4;
  ctx.lineCap = 'round';
  ctx.strokeStyle = color(1 - Math.pow(1 - alpha, 1 / steps));
  for (let step = 0; step < steps; step++) {
    ctx.lineWidth = width * (1 - (0.75 * step) / steps);
    ctx.beginPath();
    ctx.ellipse(
      CENTER.x,
      CENTER.y + dy,
      RADIUS * rx,
      RADIUS * ry,
      0,
      from * Math.PI,
      to * Math.PI,
    );
    ctx.stroke();
  }
}

export const createBubbleTexture = (): Texture =>
  paintTexture(SIZE, SIZE, (ctx) => {
    const { x, y } = CENTER;

    paintArc(ctx, deep, [1, FOOT, 2], [0, 2], { width: 10, alpha: 0.6 });

    const film = ctx.createRadialGradient(x, y - 10, 4, x, y - 6, RADIUS);
    film.addColorStop(0, white(0.05));
    film.addColorStop(0.6, white(0.12));
    film.addColorStop(0.88, white(0.4));
    film.addColorStop(1, white(0.75));
    ctx.fillStyle = film;
    traceDome(ctx, 1);
    ctx.fill();

    const depth = ctx.createLinearGradient(0, y - 16, 0, y + 14);
    depth.addColorStop(0, deep(0));
    depth.addColorStop(1, deep(0.3));
    ctx.fillStyle = depth;
    traceDome(ctx, 0.92);
    ctx.fill();

    paintArc(ctx, white, [0.7, 0.66, 0], [1.17, 1.42], {
      width: 9,
      alpha: 0.97,
    });
    paintArc(ctx, white, [0.8, 0.3, 0], [0.1, 0.4], { width: 6, alpha: 0.5 });
  });
