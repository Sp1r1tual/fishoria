import type { Texture } from 'pixi.js';

import type { DriftType } from '@/common/types';

import { createSpriteSheet, paint } from './sprite-sheet';

const CELL = 64;
const MIDDLE = CELL / 2;

type PenType = CanvasRenderingContext2D;

interface ILeaf {
  color: number;
  edge: number;
  trace: (pen: PenType) => void;
}

const traceOval =
  (width: number, belly: number) =>
  (pen: PenType): void => {
    pen.moveTo(0, -25);
    pen.bezierCurveTo(width, -14, width, belly, 0, 22);
    pen.bezierCurveTo(-width, belly, -width, -14, 0, -25);
  };

/** Angle from the tip, in turns, and distance from the middle. */
const MAPLE = [
  [0, 27],
  [0.045, 15],
  [0.09, 19],
  [0.12, 13],
  [0.17, 26],
  [0.225, 14],
  [0.27, 18],
  [0.3, 11],
  [0.36, 19],
  [0.43, 9],
  [0.5, 10],
];

const traceMaple = (pen: PenType): void => {
  const side = MAPLE.map(([turn, reach]) => {
    const angle = turn * Math.PI * 2;
    return [Math.sin(angle) * reach, -Math.cos(angle) * reach];
  });
  const other = side.map(([x, y]) => [-x, y]).reverse();
  [...side, ...other].forEach(([x, y], i) =>
    i ? pen.lineTo(x, y) : pen.moveTo(x, y),
  );
};

const LEAVES: readonly ILeaf[] = [
  { color: 0xe3b02c, edge: 0xb9781c, trace: traceOval(17, 10) },
  { color: 0xd9731f, edge: 0x9c3d16, trace: traceMaple },
  { color: 0xc9a83a, edge: 0x8d8a2c, trace: traceOval(9, 8) },
  { color: 0xb84a22, edge: 0x7c2a18, trace: traceMaple },
];

function drawLeaf(pen: PenType, { color, edge, trace }: ILeaf): void {
  pen.translate(MIDDLE, MIDDLE);
  pen.beginPath();
  trace(pen);
  pen.closePath();
  const body = pen.createLinearGradient(-16, -20, 16, 20);
  body.addColorStop(0, paint(color, 1.25));
  body.addColorStop(0.55, paint(color));
  body.addColorStop(1, paint(edge));
  pen.fillStyle = body;
  pen.fill();
  pen.lineJoin = 'round';
  pen.lineWidth = 1.5;
  pen.strokeStyle = paint(edge, 0.9, 0.8);
  pen.stroke();

  pen.lineCap = 'round';
  pen.strokeStyle = paint(edge, 0.8);
  pen.lineWidth = 2;
  pen.beginPath();
  pen.moveTo(0, -18);
  pen.quadraticCurveTo(1, 10, 2, 30);
  pen.stroke();
}

/** A seed of a poplar: a soft ball of threads. */
function drawFluff(pen: PenType, frame: number): void {
  pen.translate(MIDDLE, MIDDLE);
  const haze = pen.createRadialGradient(0, 0, 0, 0, 0, 26);
  haze.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  haze.addColorStop(0.3, 'rgba(255, 255, 255, 0.5)');
  haze.addColorStop(1, 'rgba(255, 255, 255, 0)');
  pen.fillStyle = haze;
  pen.fillRect(-MIDDLE, -MIDDLE, CELL, CELL);

  pen.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  pen.lineWidth = 1.2;
  const threads = 13;
  for (let i = 0; i < threads; i++) {
    const angle = ((i + frame * 0.37) / threads) * Math.PI * 2;
    const reach = 18 + ((i * 7 + frame * 5) % 12);
    pen.beginPath();
    pen.moveTo(0, 0);
    pen.lineTo(Math.cos(angle) * reach, Math.sin(angle) * reach);
    pen.stroke();
  }
}

const FRAMES = LEAVES.length;

export const createDriftTextures = (kind: DriftType): Texture[] =>
  createSpriteSheet(
    { cell: CELL, columns: FRAMES, frames: FRAMES },
    (pen, i) =>
      kind === 'leaves' ? drawLeaf(pen, LEAVES[i]) : drawFluff(pen, i),
  );

/** In sizes of the picture: how much of it the leaf itself takes. */
export const DRIFT_CELL = CELL;
