import { Container, Graphics } from 'pixi.js';

interface IDrop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  /** Where the drop meets the water again. */
  waterY: number;
  active: boolean;
}

const GRAVITY = 420;

/** Drops of water: the fish thrashes at the surface or comes out of it. */
export class SplashEffect {
  private static readonly POOL_SIZE = 72;
  private gfx: Graphics;
  private pool: IDrop[] = Array.from(
    { length: SplashEffect.POOL_SIZE },
    () => ({
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 0,
      waterY: 0,
      active: false,
    }),
  );

  constructor(parent: Container) {
    this.gfx = new Graphics();
    parent.addChild(this.gfx);
  }

  /** `power` 0–1: from a few drops to a big splash. */
  spawn(x: number, y: number, power: number, scale: number): void {
    let left = Math.round(4 + power * 18);
    for (const drop of this.pool) {
      if (left === 0) break;
      if (drop.active) continue;
      left--;

      drop.x = x + (Math.random() - 0.5) * 14 * scale;
      drop.y = y;
      drop.vx = (Math.random() - 0.5) * (60 + power * 110) * scale;
      drop.vy = -(50 + Math.random() * (60 + power * 120)) * scale;
      drop.size = (0.8 + Math.random() * (0.8 + power)) * scale;
      drop.waterY = y + Math.random() * 8 * scale;
      drop.active = true;
    }
  }

  update(dt: number, scale: number): void {
    this.gfx.clear();
    for (const drop of this.pool) {
      if (!drop.active) continue;

      drop.vy += GRAVITY * scale * dt;
      drop.x += drop.vx * dt;
      drop.y += drop.vy * dt;
      if (drop.vy > 0 && drop.y >= drop.waterY) {
        drop.active = false;
        continue;
      }
      this.gfx.circle(drop.x, drop.y, drop.size);
      this.gfx.fill({ color: 0xffffff, alpha: 0.65 });
    }
  }

  destroy(): void {
    this.gfx.destroy();
  }
}
