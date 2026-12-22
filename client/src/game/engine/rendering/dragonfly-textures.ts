import type { Texture } from 'pixi.js';

import { createSpriteSheet, paint, sample } from './sprite-sheet';

export interface IDragonflyColors {
  thorax: number;
  tail: number;
  eyes: number;
}

export const DRAGONFLY_KINDS: readonly IDragonflyColors[] = [
  { thorax: 0x6d9c3a, tail: 0x2f8bd6, eyes: 0x2b6f8f }, // Emperor
  { thorax: 0x8a4a2a, tail: 0xc7331d, eyes: 0x6e2016 }, // Ruddy darter
  { thorax: 0x176a72, tail: 0x149089, eyes: 0x0f3a44 }, // Demoiselle
  { thorax: 0x5d4c24, tail: 0xd8a21c, eyes: 0x4b7d52 }, // Golden-ringed
  { thorax: 0x54452f, tail: 0x86a9d0, eyes: 0x3a4a5e }, // Skimmer
];

/** Beating wings are a blur that shimmers, then come the ones at rest. */
export const BEAT_FRAMES = 4;
/** Resting wings, from spread to drooping forward. */
export const REST_FRAMES = 4;

const CELL = 256;
const COLUMNS = 4;
/** Length of the dragonfly in the pictures, px. */
export const DRAGONFLY_LENGTH = 150;
/** Its feet are here in the picture, in shares of the cell. */
export const DRAGONFLY_FEET = { x: 0.6, y: 0.6 };

/** We look at it from the side and a little from above. */
const YAW = 0.34;
const PITCH = -0.5;
const DEG = Math.PI / 180;
const BLUR_STEPS = 11;
const BEAT_SWING = 38 * DEG;

/** Lengths are in lengths of the dragonfly, `x` forward, `z` to us. */
const WINGS = {
  fore: { x: 0.2, length: 0.56, depth: 0.098, sweep: 0.1 },
  hind: { x: 0.12, length: 0.53, depth: 0.138, sweep: -0.12 },
};
type WingType = (typeof WINGS)[keyof typeof WINGS];

/** Depth of a wing from its root to its tip, against the widest place. */
const WING_SHAPE = [0.22, 0.52, 0.78, 0.95, 1, 0.96, 0.78, 0.2];
const WING_STEPS = 18;

type PointType = [number, number];

const ORIGIN = { x: DRAGONFLY_FEET.x * CELL, y: DRAGONFLY_FEET.y * CELL - 15 };

const project = (x: number, y: number, z: number): PointType => {
  const across = x * Math.cos(YAW) - z * Math.sin(YAW);
  const near = x * Math.sin(YAW) + z * Math.cos(YAW);
  const up = y * Math.cos(PITCH) + near * Math.sin(PITCH);
  return [
    ORIGIN.x + (across - 0.13) * DRAGONFLY_LENGTH,
    ORIGIN.y - (up + 0.03) * DRAGONFLY_LENGTH,
  ];
};

const trace = (ctx: CanvasRenderingContext2D, points: PointType[]): void => {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
};

/** A point of the wing: `place` along it and `depth` across, both 0–1. */
const createWingPoint =
  (wing: WingType, side: 1 | -1, angle: number, droop: number) =>
  (place: number, depth: number): PointType => {
    const along = place * wing.length;
    const chord = wing.depth * sample(WING_SHAPE, place);
    // The front edge is straight, the back one is round.
    return project(
      wing.x + along * (wing.sweep + droop) + wing.depth * 0.3 - chord * depth,
      0.05 + along * Math.sin(angle),
      side * (0.03 + along * Math.cos(angle)),
    );
  };

const drawWing = (
  ctx: CanvasRenderingContext2D,
  at: ReturnType<typeof createWingPoint>,
  alpha: number,
  hasVeins: boolean,
): void => {
  const places = Array.from(
    { length: WING_STEPS + 1 },
    (_, i) => i / WING_STEPS,
  );
  const front = places.map((place) => at(place, 0));
  const back = places.map((place) => at(place, 1)).reverse();
  const [rootX, rootY] = at(0, 0.5);
  const [tipX, tipY] = at(1, 0.5);

  // Thin film: the colour of the light on it runs along the wing.
  const film = ctx.createLinearGradient(rootX, rootY, tipX, tipY);
  film.addColorStop(0, `rgba(235, 240, 225, ${alpha * 0.8})`);
  film.addColorStop(0.35, `rgba(205, 240, 250, ${alpha})`);
  film.addColorStop(0.65, `rgba(238, 222, 250, ${alpha})`);
  film.addColorStop(1, `rgba(226, 250, 238, ${alpha * 0.9})`);
  trace(ctx, [...front, ...back]);
  ctx.closePath();
  ctx.fillStyle = film;
  ctx.fill();
  if (!hasVeins) return;

  ctx.strokeStyle = 'rgba(40, 44, 52, 0.34)';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  for (const depth of [0.22, 0.45, 0.72]) {
    trace(
      ctx,
      places.slice(0, -2).map((place) => at(place, depth)),
    );
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(40, 44, 52, 0.2)';
  for (let place = 0.12; place < 0.95; place += 0.075) {
    trace(ctx, [at(place, 0), at(place - 0.025, 1)]);
    ctx.stroke();
  }

  // The strong front edge and the dark cell near the tip.
  ctx.strokeStyle = 'rgba(28, 30, 36, 0.75)';
  ctx.lineWidth = 1.5;
  trace(ctx, front);
  ctx.stroke();
  trace(ctx, [at(0.8, 0.02), at(0.9, 0.02), at(0.9, 0.2), at(0.8, 0.2)]);
  ctx.closePath();
  ctx.fillStyle = 'rgba(35, 28, 24, 0.85)';
  ctx.fill();
};

const drawWings = (
  ctx: CanvasRenderingContext2D,
  frame: number,
  side: 1 | -1,
): void => {
  const isResting = frame >= BEAT_FRAMES;
  const pairs = side > 0 ? [WINGS.hind, WINGS.fore] : [WINGS.fore, WINGS.hind];

  for (const wing of pairs) {
    if (isResting) {
      const droop = (frame - BEAT_FRAMES) / (REST_FRAMES - 1);
      const angle = (8 - 20 * droop) * DEG;
      drawWing(
        ctx,
        createWingPoint(wing, side, angle, droop * 0.4),
        0.42,
        true,
      );
      continue;
    }

    // The two pairs beat one after the other.
    const beat = frame / BEAT_FRAMES + (wing === WINGS.fore ? 0 : 0.4);
    const middle = 8 * DEG;
    for (let i = 0; i < BLUR_STEPS; i++) {
      const swing = Math.cos((i / (BLUR_STEPS - 1)) * Math.PI) * BEAT_SWING;
      drawWing(
        ctx,
        createWingPoint(wing, side, middle + swing, 0),
        0.05,
        false,
      );
    }
    const now = middle + Math.cos(beat * Math.PI * 2) * BEAT_SWING;
    drawWing(ctx, createWingPoint(wing, side, now, 0), 0.2, false);
  }
};

const drawBall = (
  ctx: CanvasRenderingContext2D,
  [x, y]: PointType,
  [width, height]: PointType,
  color: number,
  turn = 0,
): void => {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.scale(width, height);
  const gloss = ctx.createRadialGradient(-0.1, -0.5, 0.05, 0, 0, 1);
  gloss.addColorStop(0, paint(color, 1.6));
  gloss.addColorStop(0.35, paint(color, 1.08));
  gloss.addColorStop(1, paint(color, 0.45));
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.fillStyle = gloss;
  ctx.fill();
  ctx.restore();
};

const TAIL = { from: 0.08, to: -0.55, segments: 9 };
/** Thickness of the tail from the body to its end. */
const TAIL_SHAPE = [0.034, 0.028, 0.021, 0.021, 0.024, 0.028, 0.029, 0.02];

const drawTail = (ctx: CanvasRenderingContext2D, color: number): void => {
  const at = (t: number): PointType =>
    project(
      TAIL.from + (TAIL.to - TAIL.from) * t,
      0.03 + 0.05 * Math.sin(t * Math.PI * 0.9) - 0.035 * t,
      0,
    );
  const steps = 54;
  for (let i = 0; i < steps; i++) {
    const t = i / steps;
    const [x, y] = at(t);
    const [nextX, nextY] = at(t + 1.1 / steps);
    const half = sample(TAIL_SHAPE, t) * DRAGONFLY_LENGTH;
    // Dark rings where the segments meet.
    const inSegment = (t * TAIL.segments) % 1;
    const light = inSegment > 0.78 ? 0.3 : 1;

    const gloss = ctx.createLinearGradient(x, y - half, x, y + half);
    gloss.addColorStop(0, paint(color, light * 0.85));
    gloss.addColorStop(0.3, paint(color, light === 1 ? 1.45 : 0.6));
    gloss.addColorStop(1, paint(color, light * 0.42));
    ctx.beginPath();
    ctx.moveTo(x, y - half);
    ctx.lineTo(nextX, nextY - half);
    ctx.lineTo(nextX, nextY + half);
    ctx.lineTo(x, y + half);
    ctx.closePath();
    ctx.fillStyle = gloss;
    ctx.fill();
  }

  // Two small claspers at the end.
  const [endX, endY] = at(1);
  ctx.strokeStyle = paint(color, 0.35);
  ctx.lineWidth = 2;
  for (const lean of [-2.5, 2.5]) {
    trace(ctx, [
      [endX, endY + lean * 0.4],
      [endX - 7, endY + lean],
    ]);
    ctx.stroke();
  }
};

const drawLegs = (ctx: CanvasRenderingContext2D, isResting: boolean): void => {
  ctx.strokeStyle = 'rgba(24, 22, 24, 0.92)';
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  const feetX = DRAGONFLY_FEET.x * CELL;
  const feetY = DRAGONFLY_FEET.y * CELL;
  for (const [x, knee, foot] of [
    [0.24, 13, 5],
    [0.2, 5, 1],
    [0.16, -10, -3],
  ]) {
    const [hipX, hipY] = project(x, 0, 0.02);
    trace(
      ctx,
      isResting
        ? [
            [hipX, hipY],
            [feetX + knee, (hipY + feetY) / 2 + 1],
            [feetX + foot, feetY + 2],
          ]
        : // In the air the legs are folded under the body.
          [
            [hipX, hipY],
            [hipX + 4, hipY + 7],
            [hipX - 6, hipY + 9],
          ],
    );
    ctx.stroke();
  }
};

const drawBody = (
  ctx: CanvasRenderingContext2D,
  { thorax, tail, eyes }: IDragonflyColors,
): void => {
  drawTail(ctx, tail);

  const chest = project(0.17, 0.035, 0);
  drawBall(ctx, chest, [17, 11.5], thorax, -0.18);
  // Pale stripes on the side.
  ctx.strokeStyle = paint(thorax, 1.62, 0.75);
  ctx.lineWidth = 2.2;
  for (const shift of [-5, 3]) {
    trace(ctx, [
      [chest[0] + shift - 2, chest[1] - 5],
      [chest[0] + shift + 3, chest[1] + 6],
    ]);
    ctx.stroke();
  }

  const face = project(0.3, 0.035, 0);
  drawBall(ctx, [face[0] + 3, face[1] + 2.5], [6, 5.5], thorax);
  drawBall(ctx, [face[0] - 1, face[1] - 3.5], [7, 6.5], eyes);
  drawBall(ctx, [face[0] + 1, face[1]], [8, 7.5], eyes);
  ctx.beginPath();
  ctx.arc(face[0] - 0.5, face[1] - 3, 1.7, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fill();
};

/** A dragonfly looking to the right, frame by frame. */
export const createDragonflyTextures = (colors: IDragonflyColors): Texture[] =>
  createSpriteSheet(
    { cell: CELL, columns: COLUMNS, frames: BEAT_FRAMES + REST_FRAMES },
    (ctx, frame) => {
      drawWings(ctx, frame, -1);
      drawLegs(ctx, frame >= BEAT_FRAMES);
      drawBody(ctx, colors);
      drawWings(ctx, frame, 1);
    },
  );
