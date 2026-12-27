interface IPoint {
  x: number;
  y: number;
}

interface IRopeEnds {
  /** The tip of the rod. */
  tip: IPoint;
  /** Where the line is tied or goes under the water. */
  knot: IPoint;
  /** How deep on the screen the water under the tip is. */
  nearY: number;
  /** 0 is a tight line, 1 is a very loose one. */
  slack: number;
  scale: number;
}

type DripHandlerType = (x: number, y: number, fall: number) => void;

const SEGMENTS = 22;
const STEP_SEC = 1 / 120;
const MAX_STEPS = 6;
const ITERATIONS = 10;

const GRAVITY = 700;
/** What is left of the speed after a step: the air holds a thin line, the
    water almost stops it. */
const AIR = 0.955;
const WATER = 0.82;
const BREEZE = 34;

const LOOSE = 0.25;
const TIGHT = 0.0008;
/** With less slack than this the pull beats the weight of the line. */
const HANGS_FROM = 0.12;
const STRAIGHTEN = 0.12;
/** After a cast the line is still in the air over its place. */
const CAST_ARC = 0.1;
const JUMP_PX = 70;

/** How far the waves carry the part that lies on the water. */
const BOW = { size: 4.5, pace: 0.34 };
const DRIP_HEIGHT = 5;
const DRIP_CHANCE = 0.4;

/**
 * The line from the rod to the float: it hangs, sways, lies down on the water
 * by the float and is torn off it by a strike. The water is seen from the
 * side: the nearer a place is, the lower it is on the screen.
 */
export class LineRope {
  readonly points: IPoint[] = Array.from({ length: SEGMENTS + 1 }, () => ({
    x: 0,
    y: 0,
  }));
  private readonly before: IPoint[] = this.points.map(() => ({ x: 0, y: 0 }));
  private readonly isWet: boolean[] = this.points.map(() => false);
  private readonly onDrip: DripHandlerType;
  private isLaid = false;
  private time = 0;
  private rest = 0;

  constructor(onDrip: DripHandlerType) {
    this.onDrip = onDrip;
  }

  /** The next line will be a new one. */
  clear(): void {
    this.isLaid = false;
  }

  update(dt: number, ends: IRopeEnds): void {
    const { tip, knot, scale } = ends;
    const last = this.points[SEGMENTS];
    const jump = Math.hypot(last.x - knot.x, last.y - knot.y);
    if (!this.isLaid || jump > JUMP_PX * scale) this.lay(tip, knot);

    // The rest of a frame goes over to the next one.
    this.rest = Math.min(this.rest + dt, STEP_SEC * MAX_STEPS);
    while (this.rest >= STEP_SEC) {
      this.rest -= STEP_SEC;
      this.time += STEP_SEC;
      this.step(ends);
    }
    // Between the steps the ends stay where they are tied.
    Object.assign(this.points[0], tip);
    Object.assign(last, knot);
  }

  private lay(tip: IPoint, knot: IPoint): void {
    this.isLaid = true;
    const length = Math.hypot(knot.x - tip.x, knot.y - tip.y);
    this.points.forEach((point, i) => {
      const share = i / SEGMENTS;
      point.x = tip.x + (knot.x - tip.x) * share;
      point.y =
        tip.y +
        (knot.y - tip.y) * share -
        Math.sin(share * Math.PI) * length * CAST_ARC;
      Object.assign(this.before[i], point);
      this.isWet[i] = false;
    });
  }

  private step(ends: IRopeEnds): void {
    const { tip, knot, slack, scale } = ends;
    const { points, before, time } = this;
    const weight = Math.min(1, Math.max(0, slack) / HANGS_FROM);
    const pull = STRAIGHTEN * (1 - weight);

    for (let i = 1; i < SEGMENTS; i++) {
      const point = points[i];
      const was = before[i];
      const hold = this.isWet[i] ? WATER : AIR;
      const vx = (point.x - was.x) * hold;
      const vy = (point.y - was.y) * hold;
      was.x = point.x;
      was.y = point.y;
      const breeze = this.isWet[i]
        ? 0
        : BREEZE * Math.sin(time * 0.8 + i * 0.12) * Math.sin(time * 0.31);
      point.x += vx + breeze * scale * STEP_SEC * STEP_SEC;
      point.y += vy + GRAVITY * weight * scale * STEP_SEC * STEP_SEC;
      const share = i / SEGMENTS;
      point.x += (tip.x + (knot.x - tip.x) * share - point.x) * pull;
      point.y += (tip.y + (knot.y - tip.y) * share - point.y) * pull;
    }
    Object.assign(points[0], tip);
    Object.assign(points[SEGMENTS], knot);

    const straight = Math.hypot(knot.x - tip.x, knot.y - tip.y);
    const length =
      (straight * (1 + TIGHT + LOOSE * Math.max(0, slack))) / SEGMENTS;
    for (let k = 0; k < ITERATIONS; k++) {
      this.keepLength(length);
      this.keepOverWater(ends);
    }
    this.drip(ends);
  }

  private keepLength(length: number): void {
    const { points } = this;
    for (let i = 0; i < SEGMENTS; i++) {
      const a = points[i];
      const b = points[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const now = Math.hypot(dx, dy) || 0.001;
      // A line can be pulled, but not pushed.
      if (now <= length) continue;
      const isFirst = i === 0;
      const isLast = i === SEGMENTS - 1;
      const pull = (now - length) / now / (isFirst || isLast ? 1 : 2);
      if (!isFirst) {
        a.x += dx * pull;
        a.y += dy * pull;
      }
      if (!isLast) {
        b.x -= dx * pull;
        b.y -= dy * pull;
      }
    }
  }

  /** The surface under a point, with the waves that carry the line. */
  private getWaterY(i: number, { knot, nearY, scale }: IRopeEnds): number {
    const away = 1 - i / SEGMENTS;
    const bow =
      Math.sin(away * 13 + this.time * BOW.pace) +
      0.6 * Math.sin(away * 27 - this.time * BOW.pace * 2.3);
    const ripple = Math.sin(this.time * 2.1 + i * 1.3) * 0.35;
    return (
      knot.y +
      (nearY - knot.y) * away +
      (bow * BOW.size + ripple) * scale * Math.min(1, away * 6)
    );
  }

  private keepOverWater(ends: IRopeEnds): void {
    for (let i = 1; i < SEGMENTS; i++) {
      const point = this.points[i];
      const waterY = this.getWaterY(i, ends);
      if (point.y > waterY) {
        point.y = waterY;
        this.isWet[i] = true;
      }
    }
  }

  /** What has been torn off the water loses a few drops. */
  private drip(ends: IRopeEnds): void {
    for (let i = 1; i < SEGMENTS; i++) {
      if (!this.isWet[i]) continue;
      const { x, y } = this.points[i];
      const fall = this.getWaterY(i, ends) - y;
      if (fall < DRIP_HEIGHT * ends.scale) continue;
      this.isWet[i] = false;
      const speed = Math.abs(y - this.before[i].y) / STEP_SEC;
      if (speed > 60 * ends.scale && Math.random() < DRIP_CHANCE) {
        this.onDrip(x, y, fall);
      }
    }
  }
}
