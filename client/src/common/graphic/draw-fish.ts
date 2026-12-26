import type { IFishVisualState } from '@/common/types';

import { bendFish } from './fish-body';

import perchSrc from '@/assets/landing/perch.webp';

const SEGMENTS = 40;
const FULL_SPEED = 3;
/** The sprite is sharp on a dense screen too. */
const SPRITE_SCALE = 2;

const perchImg = new Image();
perchImg.src = perchSrc;

let sprite: CanvasRenderingContext2D | null = null;

/** The bent perch on a canvas of its own: the slices must not show through. */
const drawSprite = (fish: IFishVisualState, length: number, height: number) => {
  sprite ??= document.createElement('canvas').getContext('2d');
  if (!sprite) return null;

  const { canvas } = sprite;
  canvas.width = Math.ceil(length * 1.2 * SPRITE_SCALE);
  canvas.height = Math.ceil(height * 1.5 * SPRITE_SCALE);
  sprite.setTransform(
    SPRITE_SCALE,
    0,
    0,
    SPRITE_SCALE,
    canvas.width * 0.38,
    canvas.height / 2,
  );

  const speed = Math.min(1, Math.hypot(fish.vx, fish.vy) / FULL_SPEED);
  const body = bendFish(SEGMENTS, fish.t * 9, 0.4 + 0.6 * speed);
  const cut = perchImg.naturalWidth / SEGMENTS;

  for (let i = 0; i < SEGMENTS; i++) {
    const x = body.x[i] * length;
    const width = (body.x[i + 1] - body.x[i]) * length;
    const sliceHeight = height * (1 + body.near[i] * 0.7);
    sprite.drawImage(
      perchImg,
      i * cut,
      0,
      cut,
      perchImg.naturalHeight,
      x,
      -sliceHeight / 2,
      width + 0.5,
      sliceHeight,
    );
  }

  sprite.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < SEGMENTS; i++) {
    const shade = Math.max(0, -body.turn[i]) * 0.5;
    sprite.fillStyle = `rgba(3, 22, 40, ${shade})`;
    sprite.fillRect(
      body.x[i] * length,
      -height,
      (body.x[i + 1] - body.x[i]) * length,
      height * 2,
    );
  }

  return canvas;
};

export const drawFish = (
  ctx: CanvasRenderingContext2D,
  fish: IFishVisualState,
  fishSize: number,
) => {
  if (fish.opacity <= 0.01) return;
  if (!perchImg.complete || !perchImg.naturalWidth) return;

  const length = fishSize * 3;
  const height = length * (perchImg.naturalHeight / perchImg.naturalWidth);
  const canvas = drawSprite(fish, length, height);
  if (!canvas) return;

  ctx.save();
  ctx.globalAlpha = fish.opacity;
  ctx.translate(fish.x, fish.y);
  ctx.rotate(fish.angle);
  // The perch of the picture looks to the left.
  ctx.scale(-1, Math.abs(fish.angle) > Math.PI / 2 ? -1 : 1);
  ctx.drawImage(
    canvas,
    -length * 1.2 * 0.38,
    -height * 0.75,
    length * 1.2,
    height * 1.5,
  );
  ctx.restore();
};
