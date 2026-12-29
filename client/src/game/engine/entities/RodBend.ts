import { clamp01 } from '@/common/utils/math.util';

type VectorType = [number, number, number];

interface IPull {
  /** The butt of the rod and the place the line goes to, on the screen. */
  baseX: number;
  baseY: number;
  hookX: number;
  hookY: number;
  /** 0 is a rod at rest, 1 is the most it can take. */
  tension: number;
  scale: number;
}

export interface IRodNode {
  x: number;
  y: number;
  /** The way across the rod, to its right side. */
  acrossX: number;
  acrossY: number;
  /** How tight the bend is on the screen here: 1 / px. */
  curve: number;
}

export const BEND_PIECES = 28;

/** The eye looks a little down, so what is farther away is higher up. */
const EYE = { up: Math.cos(0.3), away: Math.sin(0.3) };

/** The rod leans over the water; with a fish on it is held up, away from it. */
const LEAN = { away: 0.33, awayHeld: 0.12, side: 0.14, sideHeld: -0.24 };
const LEAN_REACH = 400;
/** The fish crosses before the rod: it goes over to the other side slowly. */
const SIDE = { from: 40, perSec: 2.5 };

/** How much farther than aside the line goes away from the eye. */
const LINE_AWAY = { least: 50, share: 0.5 };

/** Weak pull bends only the tip, strong one works down to the handle. */
const LOAD = { weak: 1.3, strong: 2.4 };
/** No blank bends tighter than this, radians for a whole rod. */
const TIGHTEST = 5.5;
/** The tip moves with the bend, and the pull turns after the tip. */
const PULL_PER_SEC = 30;
const GUESSES = 12;
const PRECISION = 0.0005;

const normalize = (v: VectorType): VectorType => {
  const length = Math.hypot(...v) || 1;
  return [v[0] / length, v[1] / length, v[2] / length];
};

/**
 * The bend of a rod: the line pulls at its tip, the handle does not give way,
 * and the blank is the softer the nearer to the tip. It bends in space, away
 * from the eye too, and never gets longer; the screen shows its projection.
 */
export class RodBend {
  readonly nodes: IRodNode[] = Array.from({ length: BEND_PIECES + 1 }, () => ({
    x: 0,
    y: 0,
    acrossX: 1,
    acrossY: 0,
    curve: 0,
  }));
  private readonly places: VectorType[] = this.nodes.map(() => [0, 0, 0]);
  private length = 1;
  private handle = 0;
  /** How easily every piece bends: the tip is many times softer. */
  private readonly softness = new Float64Array(BEND_PIECES);
  /** On which side of the rod the fish is: 1 is the right one. */
  private side = 1;
  private wantedSide = 1;
  private readonly pull: VectorType = [0, -1, 0];
  private readonly angles = new Float64Array(BEND_PIECES + 1);

  /** `taper` is how much thinner than at the handle the tip is, 0–1. */
  setModel(length: number, handle: number, taper: number): void {
    this.length = length;
    this.handle = handle;
    this.softness.forEach((_, i) => {
      // A round blank is as stiff as the fourth power of its thickness.
      this.softness[i] = (1 - (taper * i) / BEND_PIECES) ** -4;
    });
    this.places[BEND_PIECES] = [0, length, 0];
  }

  update(dt: number, pull: IPull): void {
    const { tension, scale } = pull;
    const x = (pull.hookX - pull.baseX) / scale;
    const up = (pull.baseY - pull.hookY) / scale;
    const held = clamp01(tension * 1.6);

    if (Math.abs(x) > SIDE.from) this.wantedSide = Math.sign(x);
    this.side +=
      (this.wantedSide - this.side) * (1 - Math.exp(-SIDE.perSec * dt));
    const reach = Math.max(-1, Math.min(1, x / LEAN_REACH));
    const lean =
      LEAN.side * reach * (1 - held) + LEAN.sideHeld * this.side * held;
    const away = LEAN.away + (LEAN.awayHeld - LEAN.away) * held;
    const start = normalize([lean, Math.cos(away), Math.sin(away)]);

    const load =
      Math.sign(tension) *
      (LOAD.weak * Math.abs(tension) + LOAD.strong * tension * tension);
    this.turnPull([x, up], 1 - Math.exp(-PULL_PER_SEC * dt));
    this.bend(start, load);
    this.project(pull);
  }

  /**
   * The rod lies in the plane of its handle and of the pull, so all of it is
   * told by one angle: between the blank and the pull, piece by piece.
   */
  private bend(start: VectorType, load: number): void {
    const way = load < 0 ? -1 : 1;
    const pull = normalize(this.pull).map((share) => share * way);
    const cos = start[0] * pull[0] + start[1] * pull[1] + start[2] * pull[2];
    const wanted = Math.acos(Math.max(-1, Math.min(1, cos)));
    this.findAngles(wanted, Math.abs(load));

    const aside = normalize([
      start[0] - pull[0] * cos,
      start[1] - pull[1] * cos,
      start[2] - pull[2] * cos,
    ]);
    const piece = (this.length - this.handle) / BEND_PIECES;
    let place = start.map((share) => share * this.handle);
    this.places.forEach((node, i) => {
      const [along, across] = [
        Math.cos(this.angles[i]) * piece,
        Math.sin(this.angles[i]) * piece,
      ];
      place.forEach((value, axis) => (node[axis] = value));
      place = place.map(
        (value, axis) => value + pull[axis] * along + aside[axis] * across,
      );
    });
  }

  /** The line is drawn on the screen, and the pull goes along it. */
  private turnPull(hook: [number, number], share: number): void {
    const tip = this.places[BEND_PIECES];
    const x = hook[0] - tip[0];
    const up = hook[1] - (tip[1] * EYE.up + tip[2] * EYE.away);
    const away = LINE_AWAY.least + LINE_AWAY.share * Math.hypot(x, up);
    const pull = normalize([x, (up - away * EYE.away) / EYE.up, away]);
    pull.forEach(
      (value, i) => (this.pull[i] += (value - this.pull[i]) * share),
    );
  }

  /** Finds the angle of the tip with which the handle stands as it is held. */
  private findAngles(wanted: number, load: number): void {
    let [low, lowMiss] = [0, -wanted];
    let [high, highMiss] = [wanted, this.goDown(wanted, load) - wanted];
    let wasLow = false;
    for (let i = 0; i < GUESSES; i++) {
      const guess = low - (lowMiss * (high - low)) / (highMiss - lowMiss || 1);
      const miss = this.goDown(guess, load) - wanted;
      if (Math.abs(miss) < PRECISION) return;
      // The end that stays for long counts less, or it would never be left.
      if (miss < 0) {
        [low, lowMiss] = [guess, miss];
        if (wasLow) highMiss /= 2;
      } else {
        [high, highMiss] = [guess, miss];
        if (!wasLow) lowMiss /= 2;
      }
      wasLow = miss < 0;
    }
  }

  /** From the tip, where nothing bends the blank, down to the handle. */
  private goDown(tip: number, load: number): number {
    const { angles, softness } = this;
    let angle = tip;
    let arm = 0;
    for (let i = BEND_PIECES - 1; i >= 0; i--) {
      angles[i] = angle;
      // The pull works on the blank by its arm: how far aside the tip is.
      arm += Math.sin(angle) / BEND_PIECES;
      const curve = load * arm * softness[i];
      angle += curve / (1 + curve / TIGHTEST) / BEND_PIECES;
      if (angle > Math.PI) return angle;
    }
    return angle;
  }

  private project({ baseX, baseY, scale }: IPull): void {
    const { nodes, places } = this;
    places.forEach(([x, y, z], i) => {
      nodes[i].x = baseX + x * scale;
      nodes[i].y = baseY - (y * EYE.up + z * EYE.away) * scale;
    });
    nodes.forEach((node, i) => {
      const from = i ? nodes[i - 1] : { x: baseX, y: baseY };
      const to = nodes[Math.min(BEND_PIECES, i + 1)];
      const [dx, dy] = [to.x - from.x, to.y - from.y];
      const length = Math.hypot(dx, dy);
      if (length < 0.01) return;
      const [x, y] = [-dy / length, dx / length];
      const last = i ? nodes[i - 1] : { acrossX: x, acrossY: y };
      node.curve =
        Math.hypot(x - last.acrossX, y - last.acrossY) / (length / 2);
      node.acrossX = x;
      node.acrossY = y;
    });
  }
}
