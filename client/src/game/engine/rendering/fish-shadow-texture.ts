import type { Texture } from 'pixi.js';

import { paintTexture, sample, smoothstep } from './sprite-sheet';

/** The picture runs from the mouth to the tail fin, in lengths of the body. */
export const SHADOW_LENGTH = 1.26;
/** From the spine to the side of the picture. */
export const SHADOW_HALF_WIDTH = 0.3;

const WIDTH = 256;
const HEIGHT = 122;
/** Half-width of the body from the mouth to the root of the tail. */
const BODY = [0.02, 0.09, 0.13, 0.145, 0.14, 0.12, 0.09, 0.06, 0.036, 0.024];
/** The water blurs the sides this much. */
const BLUR = 0.03;
/**
 * The dark back is seen on light water, the pale flanks and fins on dark
 * water, where the far shore is reflected.
 */
const BACK = [9, 36, 41];
const FLANK = [128, 152, 140];

/** How dense the fish is at a place seen from above, 0–1. */
function getOpacity(along: number, side: number): number {
  const half = sample(BODY, Math.min(1, along));
  const nose = smoothstep(0, 0.05, along);
  const end = smoothstep(1.04, 0.98, along);
  const edge = smoothstep(half + BLUR, half - BLUR, side);
  // The flanks fall away into the water.
  const body = edge * nose * end * (1 - 0.4 * Math.min(1, side / half));

  // The fins let the light through.
  const fin = smoothstep(0.24, 0.29, along) * smoothstep(0.46, 0.3, along);
  const finEnd = half + 0.11 * smoothstep(0.24, 0.4, along);
  const pectoral = 0.45 * fin * smoothstep(finEnd + BLUR, finEnd - BLUR, side);

  const spread = 0.024 + 0.13 * smoothstep(0.98, 1.22, along);
  const notch = 1.13 + side * 0.7;
  const tail =
    0.6 *
    smoothstep(0.96, 1.02, along) *
    smoothstep(notch + 0.03, notch - 0.03, along) *
    smoothstep(spread + BLUR, spread - BLUR, side);

  return Math.max(body, pectoral, tail);
}

/** 0 – the colour of the back, 1 – of the flanks. */
const getPaleness = (along: number, side: number): number => {
  const half = sample(BODY, Math.min(1, along));
  return 0.85 * smoothstep(0.4, 1.1, side / half);
};

/** A fish from above. The mouth is on the left. */
export const createFishShadowTexture = (): Texture =>
  paintTexture(WIDTH, HEIGHT, (ctx) => {
    const image = ctx.createImageData(WIDTH, HEIGHT);
    for (let y = 0; y < HEIGHT; y++) {
      const side = Math.abs(((y + 0.5) / HEIGHT) * 2 - 1) * SHADOW_HALF_WIDTH;
      for (let x = 0; x < WIDTH; x++) {
        const along = ((x + 0.5) / WIDTH) * SHADOW_LENGTH;
        const pale = getPaleness(along, side);
        const color = BACK.map((back, i) => back + (FLANK[i] - back) * pale);
        const alpha = 255 * getOpacity(along, side);
        image.data.set([...color, alpha], (y * WIDTH + x) * 4);
      }
    }
    ctx.putImageData(image, 0, 0);
  });
