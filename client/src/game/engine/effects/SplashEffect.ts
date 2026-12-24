import { Container, Graphics } from 'pixi.js';

import { smoothstep } from '../rendering/sprite-sheet';

interface IDrop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  /** Things far away are smaller and fall slower on the screen. */
  scale: number;
  /** Where the drop meets the water again. */
  waterY: number;
  active: boolean;
}

/** The sheet of water that a heavy body throws up, and the foam after it. */
interface ICrown {
  x: number;
  y: number;
  age: number;
  power: number;
  scale: number;
  /** Heights of its tongues, 0–1. */
  tongues: number[];
}

/** A drop falls back into the water; `strength` as in BackgroundRenderer. */
type DropHandlerType = (x: number, y: number, strength: number) => void;

const GRAVITY = 420;
const DROP_COLOR = 0xf4fafc;
/** Only some drops are big enough to leave a ring of their own. */
const RING_CHANCE = 0.3;

/** Weaker splashes are only drops. */
const CROWN_MIN_POWER = 0.45;
const CROWN_TONGUES = 9;
const CROWN_SEC = 0.42;
const FOAM_SEC = 1.3;

/** Drops of water: the fish thrashes at the surface or comes out of it. */
export class SplashEffect {
  private static readonly POOL_SIZE = 96;
  private gfx: Graphics;
  private readonly onDrop: DropHandlerType;
  private crowns: ICrown[] = [];
  private pool: IDrop[] = Array.from(
    { length: SplashEffect.POOL_SIZE },
    () => ({
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 0,
      scale: 1,
      waterY: 0,
      active: false,
    }),
  );

  constructor(parent: Container, onDrop: DropHandlerType) {
    this.onDrop = onDrop;
    this.gfx = new Graphics();
    parent.addChild(this.gfx);
  }

  /** `power` 0–1: from a few drops to a big splash. */
  spawn(x: number, y: number, power: number, scale: number): void {
    let left = Math.round(4 + power * 22);
    for (const drop of this.pool) {
      if (left === 0) break;
      if (drop.active) continue;
      left--;

      drop.x = x + (Math.random() - 0.5) * 14 * scale;
      drop.y = y;
      drop.vx = (Math.random() - 0.5) * (60 + power * 110) * scale;
      drop.vy = -(50 + Math.random() * (60 + power * 120)) * scale;
      drop.size = (0.5 + Math.random() * (0.6 + power * 0.5)) * scale;
      drop.scale = scale;
      drop.waterY = y + Math.random() * 8 * scale;
      drop.active = true;
    }

    if (power < CROWN_MIN_POWER) return;
    const tongues = Array.from(
      { length: CROWN_TONGUES },
      () => 0.35 + Math.random() * 0.65,
    );
    this.crowns.push({ x, y, age: 0, power, scale, tongues });
  }

  update(dt: number): void {
    this.gfx.clear();

    for (const crown of this.crowns) {
      crown.age += dt;
      this.drawFoam(crown);
      this.drawCrown(crown);
    }
    this.crowns = this.crowns.filter(({ age }) => age < FOAM_SEC);

    for (const drop of this.pool) {
      if (!drop.active) continue;

      drop.vy += GRAVITY * drop.scale * dt;
      drop.x += drop.vx * dt;
      drop.y += drop.vy * dt;
      if (drop.vy > 0 && drop.y >= drop.waterY) {
        drop.active = false;
        if (Math.random() < RING_CHANCE) {
          this.onDrop(drop.x, drop.waterY, 0.08 + Math.random() * 0.08);
        }
        continue;
      }
      // A flying drop is seen as a short streak.
      this.gfx
        .moveTo(drop.x, drop.y)
        .lineTo(drop.x - drop.vx * 0.022, drop.y - drop.vy * 0.022)
        .stroke({
          color: DROP_COLOR,
          alpha: 0.7,
          width: drop.size * 1.5,
          cap: 'round',
        });
    }
  }

  private drawFoam({ x, y, age, power, scale }: ICrown): void {
    const t = age / FOAM_SEC;
    const width = (7 + 24 * power * Math.sqrt(t)) * scale;
    const alpha = 0.3 * power * smoothstep(0, 0.12, t) * smoothstep(1, 0.2, t);
    for (const share of [1, 0.72, 0.42]) {
      this.gfx
        .ellipse(x, y, width * share, width * share * 0.32)
        .fill({ color: DROP_COLOR, alpha: alpha * 0.55 });
    }
  }

  private drawCrown({ x, y, age, power, scale, tongues }: ICrown): void {
    const t = age / CROWN_SEC;
    if (t >= 1) return;

    // It shoots up, opens and falls apart.
    const height = 34 * power * scale * Math.sin(Math.PI * Math.sqrt(t));
    const foot = (5 + 6 * t) * power * scale;
    const top = foot * (1.2 + 1.3 * t);
    const alpha = 0.6 * (1 - t * t);

    const last = tongues.length - 1;
    const points = [x - foot, y];
    tongues.forEach((tongue, i) => {
      const side = (i / last) * 2 - 1;
      const reach = height * tongue * (1 - 0.45 * side * side);
      points.push(x + side * top, y - reach);
      if (i === last) return;
      const gap = ((i + 0.5) / last) * 2 - 1;
      points.push(x + gap * top * 0.85, y - reach * 0.45);
    });
    points.push(x + foot, y);

    this.gfx.poly(points).fill({ color: DROP_COLOR, alpha });
  }

  destroy(): void {
    this.gfx.destroy();
  }
}
