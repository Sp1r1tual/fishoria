import type { Texture } from 'pixi.js';

import { paint, paintTexture } from './sprite-sheet';

/** Lengths are scene pixels at scale 1: the butt is at 0, the tip here. */
export const ROD_LENGTH = 280;
/** Half of the strip a rod is painted on: the guides need the room. */
export const ROD_HALF_WIDTH = 15;

/** Pixels of the picture in one pixel of the scene. */
const DETAIL = 4;
const TIP_COLOR = 0xff4444;

const CORK = 0xd7a468;
const STEEL = 0xc9cfd6;
const GOLD = 0xe6b04a;
const BRASS = 0xc99a4b;
const DARK = 0x4a4e55;
const BLACK = 0x1c1e22;

interface IRodLook {
  /** Bamboo has nodes, a telescopic rod has steps, others have one joint. */
  build: 'bamboo' | 'telescopic' | 'two-piece';
  blank: number;
  /** Second thread of the carbon cloth. */
  weave?: number;
  /** Coloured band wound around the blank above the handle. */
  spiral?: { color: number; length: number };
  wraps: number;
  /** Metal of the rings on the handle and of the joints. */
  accent: number;
  guides: { color: number; ring: number; count: number; radius: number };
  handle: {
    color: number;
    length: number;
    radius: number;
    /** Two grips with the bare blank between them. */
    isSplit?: boolean;
    cap: number;
  };
  /** Radius of the blank at the handle and at the tip. */
  radius: [number, number];
}

/** The same rods as on the pictures in the shop. */
export const ROD_LOOKS: Record<string, IRodLook> = {
  // --- Float rods ---
  rod_starter: {
    build: 'bamboo',
    blank: 0xcf9f4a,
    wraps: 0xa8322a,
    accent: 0x8a5a33,
    guides: { color: STEEL, ring: STEEL, count: 5, radius: 2.3 },
    handle: { color: 0x9a6a3e, length: 44, radius: 4.4, cap: 0xb98a3c },
    radius: [3.8, 1.1],
  },
  rod_basic: {
    build: 'telescopic',
    blank: 0xc9641c,
    wraps: 0xf0d9a0,
    accent: STEEL,
    guides: { color: STEEL, ring: 0xe8e8e8, count: 5, radius: 2.8 },
    handle: { color: 0x4a443e, length: 52, radius: 4.8, cap: BLACK },
    radius: [3.4, 0.7],
  },
  rod_amateur: {
    build: 'telescopic',
    blank: 0x2468bd,
    spiral: { color: 0xf2f5f8, length: 26 },
    wraps: 0xe9edf2,
    accent: STEEL,
    guides: { color: BLACK, ring: BLACK, count: 7, radius: 3 },
    handle: { color: 0x26282c, length: 54, radius: 5, cap: BLACK },
    radius: [3.7, 0.7],
  },
  rod_pro: {
    build: 'two-piece',
    blank: 0x33373e,
    weave: 0x6d7683,
    wraps: 0xa3222a,
    accent: STEEL,
    guides: { color: STEEL, ring: BLACK, count: 9, radius: 2.6 },
    handle: { color: CORK, length: 66, radius: 4.8, cap: BLACK },
    radius: [2.7, 0.5],
  },
  rod_advanced: {
    build: 'two-piece',
    blank: 0xb8860f,
    weave: 0x3a2c0a,
    wraps: 0x1b1b1b,
    accent: BRASS,
    guides: { color: DARK, ring: BLACK, count: 9, radius: 2.7 },
    handle: { color: CORK, length: 62, radius: 5.1, cap: BLACK },
    radius: [3, 0.55],
  },
  rod_titanium: {
    build: 'two-piece',
    blank: 0xa9b2c0,
    wraps: 0x1b63c9,
    accent: 0x5f8fe0,
    guides: { color: STEEL, ring: BLACK, count: 8, radius: 3 },
    handle: { color: 0x33373e, length: 60, radius: 5.4, cap: BLACK },
    radius: [3.2, 0.6],
  },
  rod_nanotube: {
    build: 'two-piece',
    blank: 0x12604c,
    weave: 0x25b48c,
    wraps: 0xc7a13c,
    accent: GOLD,
    guides: { color: DARK, ring: 0xc23a2a, count: 9, radius: 3 },
    handle: {
      color: 0x24272b,
      length: 62,
      radius: 5.2,
      isSplit: true,
      cap: BLACK,
    },
    radius: [3.1, 0.6],
  },
  rod_kraken: {
    build: 'telescopic',
    blank: 0x6b1518,
    weave: 0xb3282c,
    wraps: 0xe0a93a,
    accent: GOLD,
    guides: { color: GOLD, ring: 0xf4ead2, count: 7, radius: 3.9 },
    handle: { color: 0x26282c, length: 58, radius: 6.4, cap: GOLD },
    radius: [4.6, 0.9],
  },

  // --- Spinning rods ---
  rod_spinning_basic: {
    build: 'two-piece',
    blank: 0x2f7a40,
    wraps: 0xe9e4cf,
    accent: STEEL,
    guides: { color: STEEL, ring: BLACK, count: 6, radius: 3.7 },
    handle: { color: 0x303338, length: 50, radius: 4.7, cap: BLACK },
    radius: [2.7, 0.55],
  },
  rod_spinning_amateur: {
    build: 'two-piece',
    blank: 0xe8e9ec,
    wraps: 0x1b9bd1,
    accent: 0x3db3e6,
    guides: { color: STEEL, ring: BLACK, count: 6, radius: 3.6 },
    handle: { color: CORK, length: 50, radius: 4.6, cap: BLACK },
    radius: [2.5, 0.5],
  },
  rod_spinning_classic: {
    build: 'two-piece',
    blank: 0x8c1826,
    wraps: 0xe6b95a,
    accent: BRASS,
    guides: { color: DARK, ring: BLACK, count: 7, radius: 3.9 },
    handle: {
      color: CORK,
      length: 56,
      radius: 5,
      isSplit: true,
      cap: BLACK,
    },
    radius: [2.7, 0.5],
  },
  rod_spinning_pro: {
    build: 'two-piece',
    blank: 0x454950,
    weave: 0x8b94a1,
    wraps: 0xf26a1b,
    accent: 0xff7a26,
    guides: { color: DARK, ring: BLACK, count: 7, radius: 4 },
    handle: {
      color: 0x26282c,
      length: 56,
      radius: 5,
      isSplit: true,
      cap: BLACK,
    },
    radius: [2.8, 0.5],
  },
  rod_spinning_advanced: {
    build: 'two-piece',
    blank: 0xe6c21a,
    spiral: { color: 0x141414, length: 92 },
    wraps: 0x141414,
    accent: DARK,
    guides: { color: BLACK, ring: BLACK, count: 7, radius: 4.1 },
    handle: {
      color: 0x2a2c30,
      length: 58,
      radius: 5.4,
      isSplit: true,
      cap: BLACK,
    },
    radius: [3.1, 0.6],
  },
  rod_spinning_ultra: {
    build: 'two-piece',
    blank: 0x3d1d75,
    weave: 0x8b4df0,
    wraps: 0x46d9ff,
    accent: 0x8b5cf6,
    guides: { color: 0x7f8796, ring: 0x46d9ff, count: 8, radius: 4.1 },
    handle: {
      color: 0x24262b,
      length: 58,
      radius: 5.2,
      isSplit: true,
      cap: BLACK,
    },
    radius: [2.9, 0.55],
  },
  rod_spinning_ocean: {
    build: 'two-piece',
    blank: 0x123a80,
    weave: 0x2f7ad6,
    wraps: 0xf2f5f8,
    accent: STEEL,
    guides: { color: STEEL, ring: 0xdfe9f2, count: 7, radius: 4.4 },
    handle: { color: 0x1a2740, length: 66, radius: 6, cap: 0x2f74d0 },
    radius: [3.6, 0.8],
  },
  rod_spinning_leviathan: {
    build: 'two-piece',
    blank: 0x17181c,
    weave: 0x454a53,
    spiral: { color: 0xc8912a, length: 34 },
    wraps: 0xe2ae3e,
    accent: GOLD,
    guides: { color: GOLD, ring: 0x1d2a44, count: 7, radius: 4.7 },
    handle: {
      color: 0x26282c,
      length: 66,
      radius: 6.3,
      isSplit: true,
      cap: GOLD,
    },
    radius: [3.9, 0.85],
  },
};

const DEFAULT_ROD = 'rod_starter';

const getLook = (rodId: string): IRodLook =>
  ROD_LOOKS[rodId] ?? ROD_LOOKS[DEFAULT_ROD];

export interface IRodGuide {
  /** Place along the rod. */
  at: number;
  /** From the middle of the blank to the middle of the ring. */
  offset: number;
  radius: number;
}

/** Radius of the blank at `at`: it narrows evenly or step by step. */
const getBlankRadius = (look: IRodLook, at: number): number => {
  const [from, to] = look.radius;
  const { length } = look.handle;
  const t = Math.max(0, Math.min(1, (at - length) / (ROD_LENGTH - length)));
  if (look.build !== 'telescopic') return from + (to - from) * t;

  const { count } = look.guides;
  const step = Math.min(count - 1, Math.floor(t * count));
  return from * Math.pow(to / from, step / (count - 1));
};

const createGuides = (look: IRodLook): IRodGuide[] => {
  const { count, radius } = look.guides;
  const blank = ROD_LENGTH - look.handle.length;

  return Array.from({ length: count }, (_, i) => {
    const fromTip = (count - 1 - i) / count;
    // Every step of a telescopic rod ends with a guide; on the others they
    // stand closer and closer to the tip.
    const share =
      look.build === 'telescopic' ? fromTip : Math.pow(fromTip, 1.35);
    const at = ROD_LENGTH - blank * share;
    const ring = Math.max(0.9, radius * (0.24 + 0.76 * share * 1.15));
    return {
      at,
      offset: getBlankRadius(look, at - 0.1) + ring * 1.1,
      radius: ring,
    };
  });
};

/** Rings the line runs through, from the handle to the tip. */
export const getRodGuides = (rodId: string): IRodGuide[] =>
  createGuides(getLook(rodId));

/** Where the line leaves the handle. */
export const getReelSeat = (rodId: string): { at: number; offset: number } => {
  const { length, radius } = getLook(rodId).handle;
  return { at: length - 8, offset: radius };
};

export const getHandleLength = (rodId: string): number =>
  getLook(rodId).handle.length;

/** A round stick lit from one side. */
const drawTube = (
  ctx: CanvasRenderingContext2D,
  [from, to]: [number, number],
  [fromRadius, toRadius]: [number, number],
  color: number,
  gloss = 0.5,
): void => {
  const radius = Math.max(fromRadius, toRadius);
  const shade = ctx.createLinearGradient(0, -radius, 0, radius);
  shade.addColorStop(0, paint(color, 0.55));
  shade.addColorStop(0.3, paint(color, 1 + gloss));
  shade.addColorStop(0.52, paint(color));
  shade.addColorStop(1, paint(color, 0.38));

  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.moveTo(from, -fromRadius);
  ctx.lineTo(to, -toRadius);
  ctx.lineTo(to, toRadius);
  ctx.lineTo(from, fromRadius);
  ctx.fill();
};

/** Slanted threads between two places; the shading below shows through. */
const drawThreads = (
  ctx: CanvasRenderingContext2D,
  look: IRodLook,
  [from, to]: [number, number],
  { gap, slant, width }: { gap: number; slant: number; width: number },
  style: string,
): void => {
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.beginPath();
  for (let at = from; at < to; at += gap) {
    const radius = getBlankRadius(look, at);
    ctx.moveTo(at, -radius);
    ctx.lineTo(at + slant, radius);
  }
  ctx.stroke();
};

const drawBlank = (ctx: CanvasRenderingContext2D, look: IRodLook): void => {
  const { blank, accent, build, handle, guides, spiral, weave } = look;
  const from = handle.length;
  const length = ROD_LENGTH - from;

  // Drawn in short pieces: the light follows the narrowing blank.
  const pieces = build === 'telescopic' ? guides.count : 24;
  for (let i = 0; i < pieces; i++) {
    const start = from + (length * i) / pieces;
    const end = from + (length * (i + 1)) / pieces;
    drawTube(
      ctx,
      [start, end + (i < pieces - 1 ? 0.3 : 0)],
      [getBlankRadius(look, start + 0.1), getBlankRadius(look, end - 0.1)],
      blank,
    );
  }

  if (weave !== undefined) {
    const threads = { gap: 2.2, slant: 2.6, width: 0.7 };
    drawThreads(ctx, look, [from, ROD_LENGTH], threads, paint(weave, 1, 0.6));
  }
  if (spiral) {
    const threads = { gap: 9, slant: 5, width: 3.6 };
    const end = from + 4 + spiral.length;
    drawThreads(ctx, look, [from + 4, end], threads, paint(spiral.color));
  }

  if (build === 'bamboo') {
    for (let at = from + 14; at < ROD_LENGTH - 8; at += 27) {
      const radius = getBlankRadius(look, at);
      drawTube(ctx, [at - 1.4, at + 0.6], [radius, radius + 0.7], blank, 0.7);
      drawTube(ctx, [at + 0.6, at + 1.5], [radius, radius], 0x7a5a24, 0.1);
    }
  } else if (build === 'telescopic') {
    for (let i = 1; i < pieces; i++) {
      const at = from + (length * i) / pieces;
      const radius = getBlankRadius(look, at - 0.1) + 0.6;
      drawTube(ctx, [at - 3.5, at], [radius, radius], accent, 0.8);
    }
  } else {
    // The joint is near the middle, between two guides.
    const places = createGuides(look).map((guide) => guide.at);
    const next = places.findIndex((place) => place > from + length * 0.5);
    const at = (places[next - 1] + places[next]) / 2;
    const radius = getBlankRadius(look, at) + 0.7;
    drawTube(ctx, [at - 5, at + 5], [radius, radius], accent, 0.8);
  }
};

const drawGuides = (ctx: CanvasRenderingContext2D, look: IRodLook): void => {
  const { color, ring } = look.guides;

  createGuides(look).forEach(({ at, offset, radius }, i, all) => {
    const isTip = i === all.length - 1;
    const blank = getBlankRadius(look, at - 0.1);
    const foot = radius * 1.3 + 0.8;

    if (!isTip) {
      [at - foot, at + foot].forEach((place) => {
        const half = radius * 0.35 + 1.1;
        const wrap = getBlankRadius(look, place) + 0.45;
        const span: [number, number] = [place - half, place + half];
        drawTube(ctx, span, [wrap, wrap], look.wraps, 0.35);
      });
      ctx.strokeStyle = paint(color);
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(at - foot, blank);
      ctx.lineTo(at, offset - radius * 0.3);
      ctx.lineTo(at + foot, blank);
      ctx.stroke();
    }

    // We look along the rod a little, so the ring is an oval.
    ctx.beginPath();
    ctx.ellipse(at - (isTip ? 1 : 0), offset, radius * 0.55, radius, 0, 0, 7);
    ctx.strokeStyle = paint(color, 1.2);
    ctx.lineWidth = isTip ? 0.8 : 1.2;
    ctx.stroke();
    ctx.strokeStyle = paint(ring);
    ctx.lineWidth = 0.4;
    ctx.stroke();
  });

  const tip = look.radius[1] + 0.35;
  drawTube(ctx, [ROD_LENGTH - 9, ROD_LENGTH], [tip, tip], TIP_COLOR, 0.4);
};

const drawGrip = (
  ctx: CanvasRenderingContext2D,
  { color, radius }: IRodLook['handle'],
  [from, to]: [number, number],
  isCord: boolean,
): void => {
  // A little thinner in the middle, where the hand holds it.
  const middle = (from + to) / 2;
  const waist = radius * 0.92;
  const gloss = color === CORK ? 0.25 : 0.18;
  drawTube(ctx, [from, middle], [radius, waist], color, gloss);
  drawTube(ctx, [middle, to], [waist, radius], color, gloss);

  if (isCord) {
    ctx.strokeStyle = paint(color, 0.5);
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    for (let at = from + 1; at < to; at += 1.9) {
      ctx.moveTo(at, -radius);
      ctx.lineTo(at + 0.8, radius);
    }
    ctx.stroke();
    return;
  }

  // Pores of the cork or the texture of the foam.
  ctx.fillStyle = color === CORK ? paint(0x6e4522, 1, 0.55) : paint(0, 1, 0.3);
  const dots = Math.round((to - from) * 1.6);
  for (let i = 0; i < dots; i++) {
    const at = from + 1 + ((i * 0.618) % 1) * (to - from - 2);
    const side = (((i * 0.755) % 1) * 2 - 1) * waist * 0.85;
    ctx.fillRect(at, side, 0.4 + (i % 3) * 0.35, 0.4 + (i % 2) * 0.25);
  }
};

const drawHandle = (ctx: CanvasRenderingContext2D, look: IRodLook): void => {
  const { handle, accent, build, wraps } = look;
  const { length, radius, cap } = handle;

  if (build === 'bamboo') {
    drawTube(ctx, [0, length], [look.radius[0], look.radius[0]], look.blank);
    drawGrip(ctx, handle, [5, length], true);
    drawTube(ctx, [length, length + 2.5], [4.1, 4.1], wraps, 0.3);
    drawTube(ctx, [2.5, 5], [4.1, 4.1], wraps, 0.3);
    return;
  }

  const ring = (at: number, half: number, size: number): void =>
    drawTube(ctx, [at - half, at + half], [size, size], accent, 0.8);
  const seat = length - 17;

  if (handle.isSplit) {
    const bare = look.radius[0] * 1.15;
    drawTube(ctx, [4, seat], [bare, bare], look.blank);
    drawGrip(ctx, handle, [5, 15], false);
    drawGrip(ctx, handle, [seat - 13, seat], false);
    ring(15.6, 0.8, radius * 0.85);
    ring(seat - 13.6, 0.8, radius * 0.85);
  } else {
    drawGrip(ctx, handle, [5, seat], false);
  }

  // The reel seat: a dark tube, a hood on each side and a nut.
  const tube = radius * 0.76;
  drawTube(ctx, [seat, length], [tube, tube], BLACK, 0.4);
  ring(seat + 1.4, 1.4, radius * 0.96);
  ring(length - 3.4, 1.8, radius * 0.94);
  ring(length - 6.6, 0.5, radius * 0.86);
  drawTube(
    ctx,
    [length - 1.6, length + 5],
    [radius * 0.8, look.radius[0] + 0.3],
    handle.color,
    0.2,
  );
  drawTube(ctx, [0, 4.4], [radius * 0.96, radius * 1.08], cap, 0.5);
  ring(4.9, 0.6, radius * 1.08);
};

/** The rod lies along the picture: the butt on the left, guides below. */
export function createRodTexture(rodId: string): Texture {
  const look = getLook(rodId);

  return paintTexture(
    ROD_LENGTH * DETAIL,
    ROD_HALF_WIDTH * 2 * DETAIL,
    (ctx) => {
      ctx.scale(DETAIL, DETAIL);
      ctx.translate(0, ROD_HALF_WIDTH);
      ctx.lineJoin = 'round';
      drawBlank(ctx, look);
      drawGuides(ctx, look);
      drawHandle(ctx, look);
    },
  );
}
