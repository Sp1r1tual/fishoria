import type { Texture } from 'pixi.js';

import type { BirdType } from '@/common/types';

import {
  createSpriteSheet,
  mixPaint,
  paint,
  sample,
  smoothstep,
} from './sprite-sheet';

export const FLAP_FRAMES = 14;
export const GLIDE_FRAMES = [14, 15] as const;
const FRAMES = FLAP_FRAMES + GLIDE_FRAMES.length;

const CELL = 128;
const COLUMNS = 4;
export const BIRD_LENGTH = 58;

const YAW = 0.42;
const PITCH = 0.34;
const WING_STEPS = 16;
/** The wing is painted so many times on the way it goes within one frame. */
const BLUR_STEPS = 7;
/** Colours of feathers go over into each other, in lengths of a bird. */
const SOFT_EDGE = 0.018;
const WRIST = { from: 0.28, to: 0.56 };

const DEG = Math.PI / 180;

interface IBirdLook {
  body: readonly [number, number, number][];
  back: number;
  belly: number;
  patches: readonly { from: number; to: number; color: number }[];
  beak: { length: number; thickness: number; color: number };
  tail: {
    length: number;
    width: number;
    fork: number;
    color: number;
    band?: number;
  };
  wing: {
    x: number;
    length: number;
    chord: readonly number[];
    sweep: readonly [number, number];
    top: number;
    flight: number;
    under: number;
    tip: { from: number; color: number };
    bar?: { from: number; to: number; color: number };
  };
  stroke: { arm: readonly [number, number]; hand: readonly [number, number] };
  /** How many frames the wing goes through before the eye sees it. */
  blur: number;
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
    back: 0xe2e6e8,
    belly: 0xf2f2ee,
    patches: [{ from: -0.2, to: 0.16, color: 0xb4bcc3 }],
    beak: { length: 0.08, thickness: 0.028, color: 0xc99a4c },
    tail: { length: 0.16, width: 0.1, fork: 0, color: 0xffffff },
    wing: {
      x: 0.1,
      length: 1.12,
      chord: [0.2, 0.2, 0.19, 0.165, 0.12, 0.07, 0.01],
      sweep: [-0.12, 0.42],
      top: 0xa9b3bb,
      flight: 0xc6cdd2,
      under: 0xe4e6e5,
      tip: { from: 0.8, color: 0x2c3136 },
    },
    stroke: { arm: [10, 30], hand: [-2, 36] },
    blur: 0.7,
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
    back: 0x9a8f80,
    belly: 0xd8d1c4,
    patches: [
      { from: -0.5, to: -0.27, color: 0x4a433b },
      { from: 0.07, to: 0.25, color: 0x7a5740 },
      { from: 0.255, to: 0.28, color: 0xcfc9bc },
      { from: 0.285, to: 0.6, color: 0x35694f },
    ],
    beak: { length: 0.08, thickness: 0.03, color: 0x9c8a4e },
    tail: { length: 0.12, width: 0.08, fork: 0, color: 0xc9c2b4 },
    wing: {
      x: 0.05,
      length: 0.76,
      chord: [0.27, 0.28, 0.26, 0.21, 0.15, 0.09, 0.01],
      sweep: [-0.05, 0.4],
      top: 0x9c9082,
      flight: 0x82776a,
      under: 0xdfd9cd,
      tip: { from: 0.8, color: 0x655c51 },
      bar: { from: 0.1, to: 0.4, color: 0x3a4a78 },
    },
    stroke: { arm: [6, 42], hand: [2, 50] },
    blur: 1.3,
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
    back: 0x93a0ae,
    belly: 0xb0bac4,
    patches: [
      { from: 0.19, to: 0.28, color: 0x6f8a84 },
      { from: 0.28, to: 0.6, color: 0x6f7d8c },
    ],
    beak: { length: 0.06, thickness: 0.026, color: 0x3b3a3e },
    tail: {
      length: 0.2,
      width: 0.13,
      fork: 0,
      color: 0x8e9ba8,
      band: 0x2f343c,
    },
    wing: {
      x: 0.08,
      length: 0.8,
      chord: [0.29, 0.3, 0.28, 0.23, 0.16, 0.09, 0.01],
      sweep: [-0.1, 0.46],
      top: 0xb0bbc6,
      flight: 0x8b98a5,
      under: 0xc3ccd4,
      tip: { from: 0.82, color: 0x3a4048 },
      bar: { from: 0.05, to: 0.5, color: 0x2f343c },
    },
    stroke: { arm: [14, 48], hand: [10, 54] },
    blur: 1.3,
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
    back: 0x4a5c86,
    belly: 0xf0e5d3,
    patches: [{ from: 0.27, to: 0.5, color: 0x9a553a }],
    beak: { length: 0.035, thickness: 0.022, color: 0x1a1a1e },
    tail: { length: 0.3, width: 0.1, fork: 0.75, color: 0x3f4d70 },
    wing: {
      x: 0.12,
      length: 0.92,
      chord: [0.17, 0.17, 0.155, 0.125, 0.09, 0.05, 0.005],
      sweep: [0.02, 0.86],
      top: 0x516392,
      flight: 0x44527a,
      under: 0x9a9698,
      tip: { from: 0.7, color: 0x35405e },
    },
    stroke: { arm: [8, 38], hand: [2, 42] },
    blur: 1.3,
  },
};

interface IWingPose {
  arm: number;
  hand: number;
  fold: number;
}

const GLIDE: IWingPose = { arm: 15 * DEG, hand: -3 * DEG, fold: 0.1 };

const getPose = ({ stroke }: IBirdLook, frame: number): IWingPose => {
  if (frame === GLIDE_FRAMES[1]) return GLIDE;

  const isOpening = frame === GLIDE_FRAMES[0];
  const phase = isOpening ? Math.PI / 2 : (frame / FLAP_FRAMES) * Math.PI * 2;
  const [arm, armSwing] = stroke.arm;
  const [hand, handSwing] = stroke.hand;
  const pose = {
    arm: (arm + armSwing * Math.cos(phase)) * DEG,
    hand: (hand + handSwing * Math.cos(phase - 0.65)) * DEG,
    // Half of the way up the wing is folded.
    fold: Math.max(0, -Math.sin(phase)) ** 2,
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

/** From the front edge of the wing to the back one, side by side. */
const BANDS = [
  { from: 0, to: 0.32, part: 'top', light: 1.06 },
  { from: 0.32, to: 0.64, part: 'top', light: 0.94 },
  { from: 0.64, to: 1, part: 'flight', light: 0.88 },
] as const;
const COLOR_STOPS = 6;

/** One pass over the wing: from the shoulder to the tip. */
const paintWing = (
  ctx: CanvasRenderingContext2D,
  { wing }: IBirdLook,
  ribs: IRib[],
  side: 1 | -1,
): void => {
  const at = ({ x, y, z, chord }: IRib, depth: number) =>
    project(x + chord * (0.35 - depth), y - chord * depth * 0.12, side * z);
  const front = ribs.map((rib) => at(rib, 0));
  const back = ribs.map((rib) => at(rib, 1));

  const [startX, startY] = front[0];
  const [endX, endY] = front[WING_STEPS];
  const reach = (endX - startX) ** 2 + (endY - startY) ** 2 || 1;
  let last = 0;
  const stops = Array.from({ length: COLOR_STOPS }, (_, k) => {
    const i = Math.round((k / (COLOR_STOPS - 1)) * (WING_STEPS - 1));
    const [a, b, d] = [front[i], front[i + 1], back[i]];
    const [spanX, spanY] = [b[0] - a[0], b[1] - a[1]];
    const [chordX, chordY] = [d[0] - a[0], d[1] - a[1]];
    const size = Math.hypot(spanX, spanY) * Math.hypot(chordX, chordY) || 1;
    const turn = ((spanX * chordY - spanY * chordX) * side) / size;
    const along =
      ((a[0] - startX) * (endX - startX) + (a[1] - startY) * (endY - startY)) /
      reach;
    last = Math.max(last, Math.min(1, along));
    return {
      along: last,
      // Seen from above, from below or almost from its edge.
      above: smoothstep(-0.25, 0.25, turn),
      dark: smoothstep(
        wing.tip.from - 0.16,
        wing.tip.from + 0.06,
        i / (WING_STEPS - 1),
      ),
    };
  });

  for (const { from, to, part, light } of BANDS) {
    const color = ctx.createLinearGradient(startX, startY, endX, endY);
    for (const { along, above, dark } of stops) {
      const shade = light * (0.84 + 0.2 * above) * (side > 0 ? 1 : 0.84);
      color.addColorStop(
        along,
        mixPaint(
          [wing.under, wing[part], wing.tip.color],
          [above, dark],
          shade,
        ),
      );
    }
    ctx.fillStyle = color;
    ctx.beginPath();
    ribs.forEach((rib) => ctx.lineTo(...at(rib, from)));
    for (let i = WING_STEPS; i >= 0; i--) {
      // The feathers of the hand stand a little apart.
      const isShort = to === 1 && i % 2 === 1 && i / WING_STEPS > WRIST.from;
      ctx.lineTo(...at(ribs[i], isShort ? 0.9 : to));
    }
    ctx.fill();
  }

  const { bar } = wing;
  if (!bar || stops[1].above < 0.5) return;
  const inBar = ribs.filter((_, i) => {
    const place = i / WING_STEPS;
    return place > bar.from && place < bar.to;
  });
  ctx.fillStyle = paint(bar.color, 0.9);
  ctx.beginPath();
  inBar.forEach((rib) => ctx.lineTo(...at(rib, 0.68)));
  inBar.reverse().forEach((rib) => ctx.lineTo(...at(rib, 0.84)));
  ctx.fill();
};

/** A fast wing is seen in all the places it goes through at once. */
const drawWing = (
  ctx: CanvasRenderingContext2D,
  layer: CanvasRenderingContext2D,
  look: IBirdLook,
  frame: number,
  side: 1 | -1,
): void => {
  if (frame >= FLAP_FRAMES) {
    paintWing(ctx, look, getRibs(look, getPose(look, frame)), side);
    return;
  }
  layer.clearRect(0, 0, CELL, CELL);
  layer.globalCompositeOperation = 'lighter';
  layer.globalAlpha = 1 / BLUR_STEPS;
  for (let i = 0; i < BLUR_STEPS; i++) {
    const shift = (i / (BLUR_STEPS - 1) - 0.5) * look.blur;
    paintWing(layer, look, getRibs(look, getPose(look, frame + shift)), side);
  }
  ctx.drawImage(layer.canvas, 0, 0);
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
    const [left] = project(from - SOFT_EDGE, 0, 0);
    const [right] = project(to + SOFT_EDGE, 0, 0);
    const soft = (2 * SOFT_EDGE) / (to - from + 2 * SOFT_EDGE);
    const patch = ctx.createLinearGradient(left, 0, right, 0);
    patch.addColorStop(0, paint(color, 1, 0));
    patch.addColorStop(Math.min(0.5, soft), paint(color));
    patch.addColorStop(Math.max(0.5, 1 - soft), paint(color));
    patch.addColorStop(1, paint(color, 1, 0));
    ctx.fillStyle = patch;
    ctx.fillRect(left, 0, right - left, CELL);
  }

  const shade = ctx.createLinearGradient(0, top, 0, bottom);
  shade.addColorStop(0, 'rgba(255, 255, 255, 0.2)');
  shade.addColorStop(0.35, 'rgba(255, 255, 255, 0)');
  shade.addColorStop(0.45, 'rgba(20, 26, 38, 0.06)');
  shade.addColorStop(1, 'rgba(20, 26, 38, 0.34)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, CELL, CELL);
  ctx.restore();

  const [eyeX, eyeY] = project(headX - 0.07, beakY + 0.022, 0);
  ctx.beginPath();
  ctx.arc(eyeX, eyeY, 0.8, 0, Math.PI * 2);
  ctx.fillStyle = '#0d0d10';
  ctx.fill();
};

export const createBirdTextures = (type: BirdType): Texture[] => {
  const canvas = document.createElement('canvas');
  canvas.width = CELL;
  canvas.height = CELL;
  const layer = canvas.getContext('2d');
  if (!layer) throw new Error('Could not get 2d context');

  return createSpriteSheet(
    { cell: CELL, columns: COLUMNS, frames: FRAMES },
    (ctx, frame) => {
      const look = LOOKS[type];
      drawWing(ctx, layer, look, frame, -1);
      drawTail(ctx, look);
      drawBody(ctx, look);
      drawWing(ctx, layer, look, frame, 1);
    },
  );
};
