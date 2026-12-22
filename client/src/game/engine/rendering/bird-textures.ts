import type { Texture } from 'pixi.js';

import type { BirdType } from '@/common/types';

import { createSpriteSheet, paint, sample, smoothstep } from './sprite-sheet';

/** Frames of one flap; after them the wings open for gliding. */
export const FLAP_FRAMES = 14;
export const GLIDE_FRAMES = [14, 15] as const;
const FRAMES = FLAP_FRAMES + GLIDE_FRAMES.length;

const CELL = 128;
const COLUMNS = 4;
/** Length of a bird from beak to tail in the pictures, px. */
export const BIRD_LENGTH = 58;

/** The bird flies a little towards us and we look at it from below. */
const YAW = 0.42;
const PITCH = 0.34;
const WING_STEPS = 14;
/** Place of the wrist on the wing. */
const WRIST = { from: 0.28, to: 0.56 };

const DEG = Math.PI / 180;

/**
 * All sizes are in lengths of the bird: `x` runs forward, `y` up and `z`
 * to us from the middle of the body.
 */
interface IBirdLook {
  /** Outline of the body from tail to beak: x, top, bottom. */
  body: readonly [number, number, number][];
  back: number;
  belly: number;
  /** Painted parts of the body, by x. */
  patches: readonly { from: number; to: number; color: number }[];
  beak: { length: number; thickness: number; color: number };
  tail: {
    length: number;
    width: number;
    /** How much longer the sides are than the middle. */
    fork: number;
    color: number;
    band?: number;
  };
  wing: {
    x: number;
    length: number;
    /** Depth of the wing from the shoulder to the tip. */
    chord: readonly number[];
    /** How far back the arm and the hand lean. */
    sweep: readonly [number, number];
    top: number;
    flight: number;
    under: number;
    tip: { from: number; color: number };
    bar?: { from: number; to: number; color: number };
  };
  /** Degrees above the body: middle and swing of the arm and of the hand. */
  stroke: { arm: readonly [number, number]; hand: readonly [number, number] };
}

const LOOKS: Record<BirdType, IBirdLook> = {
  gull: {
    body: [
      [-0.4, 0.03, -0.02],
      [-0.24, 0.06, -0.06],
      [0, 0.1, -0.115],
      [0.2, 0.09, -0.11],
      [0.33, 0.085, -0.06],
      [0.42, 0.085, -0.02],
      [0.48, 0.045, 0],
    ],
    back: 0xe9eef2,
    belly: 0xffffff,
    patches: [{ from: -0.2, to: 0.16, color: 0xc3ccd4 }],
    beak: { length: 0.09, thickness: 0.032, color: 0xe8a72c },
    tail: { length: 0.16, width: 0.1, fork: 0, color: 0xffffff },
    wing: {
      x: 0.1,
      length: 1.12,
      chord: [0.2, 0.2, 0.19, 0.165, 0.12, 0.07, 0.01],
      sweep: [-0.12, 0.42],
      top: 0xb7c2cc,
      flight: 0xd3dbe2,
      under: 0xf2f5f7,
      tip: { from: 0.78, color: 0x20262c },
    },
    stroke: { arm: [10, 30], hand: [-2, 36] },
  },
  duck: {
    body: [
      [-0.4, 0.035, -0.03],
      [-0.28, 0.075, -0.075],
      [-0.06, 0.115, -0.135],
      [0.12, 0.095, -0.115],
      [0.24, 0.055, -0.045],
      [0.34, 0.055, -0.015],
      [0.42, 0.088, 0],
      [0.49, 0.06, 0.01],
    ],
    back: 0x8b7f72,
    belly: 0xd9d3c8,
    patches: [
      { from: -0.5, to: -0.27, color: 0x2a2622 },
      { from: 0.06, to: 0.25, color: 0x6b3f28 },
      { from: 0.25, to: 0.285, color: 0xf4f1ea },
      { from: 0.285, to: 0.6, color: 0x1d5a3c },
    ],
    beak: { length: 0.09, thickness: 0.035, color: 0xd9b23c },
    tail: { length: 0.12, width: 0.08, fork: 0, color: 0xe7e1d6 },
    wing: {
      x: 0.05,
      length: 0.76,
      chord: [0.27, 0.28, 0.26, 0.21, 0.15, 0.09, 0.01],
      sweep: [-0.05, 0.4],
      top: 0x85786a,
      flight: 0x6b6056,
      under: 0xe6e1d8,
      tip: { from: 0.8, color: 0x4a423a },
      bar: { from: 0.08, to: 0.42, color: 0x2f55b8 },
    },
    stroke: { arm: [6, 42], hand: [2, 50] },
  },
  pigeon: {
    body: [
      [-0.36, 0.045, -0.04],
      [-0.2, 0.095, -0.09],
      [0, 0.125, -0.145],
      [0.16, 0.115, -0.135],
      [0.27, 0.1, -0.06],
      [0.35, 0.095, -0.01],
      [0.41, 0.05, 0.01],
    ],
    back: 0x74849a,
    belly: 0x92a0b3,
    patches: [
      { from: 0.19, to: 0.28, color: 0x55736f },
      { from: 0.28, to: 0.6, color: 0x55647a },
    ],
    beak: { length: 0.06, thickness: 0.026, color: 0x3b3a3e },
    tail: {
      length: 0.2,
      width: 0.13,
      fork: 0,
      color: 0x73829a,
      band: 0x2f343c,
    },
    wing: {
      x: 0.08,
      length: 0.8,
      chord: [0.29, 0.3, 0.28, 0.23, 0.16, 0.09, 0.01],
      sweep: [-0.1, 0.46],
      top: 0x94a2b4,
      flight: 0x6d7b8e,
      under: 0x98a5b6,
      tip: { from: 0.82, color: 0x3a4048 },
      bar: { from: 0.05, to: 0.5, color: 0x2f343c },
    },
    stroke: { arm: [14, 48], hand: [10, 54] },
  },
  swallow: {
    body: [
      [-0.28, 0.025, -0.02],
      [-0.14, 0.055, -0.06],
      [0.04, 0.085, -0.09],
      [0.19, 0.08, -0.08],
      [0.29, 0.078, -0.045],
      [0.37, 0.04, -0.01],
    ],
    back: 0x22335f,
    belly: 0xf3e4cf,
    patches: [{ from: 0.27, to: 0.5, color: 0x8c3a1f }],
    beak: { length: 0.035, thickness: 0.022, color: 0x1a1a1e },
    tail: { length: 0.3, width: 0.1, fork: 0.75, color: 0x1d2a4c },
    wing: {
      x: 0.12,
      length: 0.92,
      chord: [0.17, 0.17, 0.155, 0.125, 0.09, 0.05, 0.005],
      sweep: [0.02, 0.86],
      top: 0x263a6e,
      flight: 0x1c2645,
      under: 0x625e63,
      tip: { from: 0.7, color: 0x161d33 },
    },
    stroke: { arm: [8, 38], hand: [2, 42] },
  },
};

/** What the wings do in a frame: angles in radians, `fold` 0–1. */
interface IWingPose {
  arm: number;
  hand: number;
  fold: number;
}

const GLIDE: IWingPose = { arm: 15 * DEG, hand: -3 * DEG, fold: 0.1 };

const getPose = ({ stroke }: IBirdLook, frame: number): IWingPose => {
  if (frame === GLIDE_FRAMES[1]) return GLIDE;

  // The flap goes on into gliding from the middle of its way down.
  const isOpening = frame === GLIDE_FRAMES[0];
  const phase = isOpening ? Math.PI / 2 : (frame / FLAP_FRAMES) * Math.PI * 2;
  const [arm, armSwing] = stroke.arm;
  const [hand, handSwing] = stroke.hand;
  const pose = {
    arm: (arm + armSwing * Math.cos(phase)) * DEG,
    // The hand follows the arm a little later.
    hand: (hand + handSwing * Math.cos(phase - 0.65)) * DEG,
    // On the way up the wing is half closed.
    fold: phase > Math.PI ? Math.sin(phase - Math.PI) ** 2 : 0,
  };
  if (!isOpening) return pose;
  return {
    arm: (pose.arm + GLIDE.arm) / 2,
    hand: (pose.hand + GLIDE.hand) / 2,
    fold: GLIDE.fold / 2,
  };
};

type PointType = [number, number];

const project = (x: number, y: number, z: number): PointType => {
  const across = x * Math.cos(YAW) - z * Math.sin(YAW);
  const near = x * Math.sin(YAW) + z * Math.cos(YAW);
  const up = y * Math.cos(PITCH) + near * Math.sin(PITCH);
  return [CELL / 2 + across * BIRD_LENGTH, CELL / 2 - up * BIRD_LENGTH];
};

const fillShape = (
  ctx: CanvasRenderingContext2D,
  points: PointType[],
  style: string | CanvasGradient,
): void => {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = style;
  ctx.fill();
  // Hides the seams between the pieces.
  ctx.strokeStyle = style;
  ctx.lineWidth = 0.7;
  ctx.lineJoin = 'round';
  ctx.stroke();
};

interface IRib {
  x: number;
  y: number;
  z: number;
  chord: number;
}

/** The bones of the wing, from the shoulder to the tip. */
const getRibs = ({ wing }: IBirdLook, pose: IWingPose): IRib[] => {
  const ribs: IRib[] = [{ x: wing.x, y: 0.05, z: 0.05, chord: wing.chord[0] }];
  const [armSweep, handSweep] = wing.sweep;
  const length = (wing.length / WING_STEPS) * (1 - 0.28 * pose.fold);

  for (let i = 1; i <= WING_STEPS; i++) {
    const place = i / WING_STEPS;
    const bend = smoothstep(WRIST.from, WRIST.to, place);
    const angle = pose.arm + (pose.hand - pose.arm) * bend;
    const sweep =
      armSweep +
      (handSweep - armSweep) * bend +
      pose.fold * (0.85 * bend - 0.1);
    const lean = length / Math.hypot(1, sweep);
    const last = ribs[i - 1];
    ribs.push({
      x: last.x - sweep * lean,
      y: last.y + Math.sin(angle) * lean,
      z: last.z + Math.cos(angle) * lean,
      chord: sample(wing.chord, place),
    });
  }
  return ribs;
};

/** `side`: 1 for the wing near us, -1 for the far one. */
const drawWing = (
  ctx: CanvasRenderingContext2D,
  look: IBirdLook,
  pose: IWingPose,
  side: 1 | -1,
): void => {
  const { wing } = look;
  const ribs = getRibs(look, pose);
  /** `depth`: 0 at the front edge of the wing, 1 at the back one. */
  const at = ({ x, y, z, chord }: IRib, depth: number) =>
    project(x + chord * (0.35 - depth), y - chord * depth * 0.12, side * z);

  for (let i = 0; i < WING_STEPS; i++) {
    const place = (i + 0.5) / WING_STEPS;
    const piece = (from: number, to: number) => [
      at(ribs[i], from),
      at(ribs[i + 1], from),
      at(ribs[i + 1], to),
      at(ribs[i], to),
    ];

    // The way round the corners tells which side of the wing we see.
    const [a, b, , d] = piece(0, 1);
    const turn = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]);
    const isTop = turn * side > 0;
    const isTip = place > wing.tip.from;
    const light = (isTop ? 1 : 0.8) * (side > 0 ? 1 : 0.86);

    const front = isTip ? wing.tip.color : isTop ? wing.top : wing.under;
    const back = isTip ? wing.tip.color : isTop ? wing.flight : wing.under;
    fillShape(ctx, piece(0.5, 1), paint(back, light * 0.93));
    fillShape(ctx, piece(0, 0.55), paint(front, light));

    const { bar } = wing;
    if (bar && isTop && place > bar.from && place < bar.to)
      fillShape(ctx, piece(0.62, 0.84), paint(bar.color, light));
  }
};

const drawTail = (
  ctx: CanvasRenderingContext2D,
  { body, tail }: IBirdLook,
): void => {
  const root = body[0][0] + 0.06;
  const end = root - 0.06 - tail.length;
  const half = tail.width;
  const fan = (from: number, to: number) => {
    const edge = (share: number, z: number) =>
      project(root + (end - root) * share, 0.01, z * (0.3 + 0.7 * share));
    const middle = 1 - tail.fork * 0.7;
    return [
      edge(from, half),
      edge(to, half),
      edge(to * middle, half * 0.25),
      edge(to * middle, -half * 0.25),
      edge(to, -half),
      edge(from, -half),
    ];
  };
  fillShape(ctx, fan(0, 1), paint(tail.color, 0.92));
  if (tail.band !== undefined)
    fillShape(ctx, fan(0.74, 0.94), paint(tail.band));
};

const drawBody = (ctx: CanvasRenderingContext2D, look: IBirdLook): void => {
  const { body, beak } = look;
  const [headX, headTop, headBottom] = body[body.length - 1];
  const beakY = (headTop + headBottom) / 2;
  fillShape(
    ctx,
    [
      project(headX - 0.03, beakY + beak.thickness, 0),
      project(headX + beak.length, beakY - beak.thickness * 0.3, 0),
      project(headX - 0.03, beakY - beak.thickness, 0),
    ],
    paint(beak.color),
  );

  const outline = [
    ...body.map(([x, top]) => project(x, top, 0)),
    ...[...body].reverse().map(([x, , bottom]) => project(x, bottom, 0)),
  ];
  const middle = (i: number): PointType => {
    const [ax, ay] = outline[i % outline.length];
    const [bx, by] = outline[(i + 1) % outline.length];
    return [(ax + bx) / 2, (ay + by) / 2];
  };

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(...middle(0));
  outline.forEach((_, i) => {
    ctx.quadraticCurveTo(
      ...outline[(i + 1) % outline.length],
      ...middle(i + 1),
    );
  });
  ctx.closePath();
  ctx.clip();

  const top = CELL / 2 - 0.13 * BIRD_LENGTH;
  const bottom = CELL / 2 + 0.14 * BIRD_LENGTH;
  const coat = ctx.createLinearGradient(0, top, 0, bottom);
  coat.addColorStop(0.1, paint(look.back));
  coat.addColorStop(0.45, paint(look.back));
  coat.addColorStop(0.62, paint(look.belly));
  ctx.fillStyle = coat;
  ctx.fillRect(0, 0, CELL, CELL);

  for (const { from, to, color } of look.patches) {
    const [left] = project(from, 0, 0);
    const [right] = project(to, 0, 0);
    ctx.fillStyle = paint(color);
    ctx.fillRect(left, 0, right - left, CELL);
  }

  // The sun is above: the back is lit, the belly is in the shade.
  const shade = ctx.createLinearGradient(0, top, 0, bottom);
  shade.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
  shade.addColorStop(0.4, 'rgba(255, 255, 255, 0)');
  shade.addColorStop(0.55, 'rgba(20, 28, 45, 0)');
  shade.addColorStop(1, 'rgba(20, 28, 45, 0.42)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, CELL, CELL);
  ctx.restore();

  const [eyeX, eyeY] = project(headX - 0.07, beakY + 0.022, 0);
  ctx.beginPath();
  ctx.arc(eyeX, eyeY, 1.1, 0, Math.PI * 2);
  ctx.fillStyle = '#0d0d10';
  ctx.fill();
};

/** A bird flying to the right, frame by frame. */
export const createBirdTextures = (type: BirdType): Texture[] =>
  createSpriteSheet(
    { cell: CELL, columns: COLUMNS, frames: FRAMES },
    (ctx, frame) => {
      const look = LOOKS[type];
      const pose = getPose(look, frame);
      drawWing(ctx, look, pose, -1);
      drawTail(ctx, look);
      drawBody(ctx, look);
      drawWing(ctx, look, pose, 1);
    },
  );
