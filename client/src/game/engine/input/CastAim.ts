import { Graphics, type Container } from 'pixi.js';

import { clamp01 } from '@/common/utils/math.util';

import type { ILakeConfig } from '@/common/types';

import { validateCast } from '@/game/domain/mechanics/CastingSystem';
import { getRenderScale } from '@/game/utils/ScreenUtils';

const STEPS: Record<string, readonly [number, number]> = {
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
};

/** In shares of the screen a second. The first moments are slow, to be exact. */
const SPEED = { x: 0.42, y: 0.34, start: 0.25, gainSec: 0.7 };
const PAD = { x: 0.03, top: 0.03, bottom: 0.94 };
const FADE_SEC = 0.15;
const RING = { width: 17, height: 7 };

/**
 * The place on the water where a player with a keyboard casts. Nobody else sees
 * it: it comes with the first press and goes with a touch of the water.
 */
export class CastAim {
  private readonly gfx = new Graphics({ alpha: 0 });
  private readonly config: ILakeConfig;
  private readonly held = new Set<string>();
  private place = { x: 0.5, y: 0.7 };
  private heldSec = 0;
  private time = 0;
  private isUsed = false;

  constructor(layer: Container, config: ILakeConfig) {
    this.config = config;
    const { waterBoundaryY } = config.environment;
    this.place.y = waterBoundaryY + (1 - waterBoundaryY) * 0.45;

    this.gfx
      .ellipse(0, 0, RING.width, RING.height)
      .fill({ color: 0x06121f, alpha: 0.28 })
      .stroke({ color: 0xffffff, width: 1.8, alpha: 0.95 })
      .ellipse(0, 0, 2.2, 1.4)
      .fill({ color: 0xffffff });
    layer.addChild(this.gfx);
  }

  /** Returns whether the key is one of the aim. */
  press(code: string): boolean {
    if (!(code in STEPS)) return false;
    if (this.held.size === 0) this.heldSec = 0;
    this.held.add(code);
    this.isUsed = true;
    return true;
  }

  release(code: string): void {
    this.held.delete(code);
  }

  releaseAll(): void {
    this.held.clear();
  }

  hide(): void {
    this.isUsed = false;
    this.releaseAll();
  }

  take(width: number, height: number): { x: number; y: number } {
    this.isUsed = true;
    return { x: this.place.x * width, y: this.place.y * height };
  }

  update(dt: number, width: number, height: number, isIdle: boolean): void {
    if (!isIdle) this.releaseAll();
    this.move(dt);

    const { gfx } = this;
    const step = dt / FADE_SEC;
    gfx.alpha = clamp01(gfx.alpha + (this.isUsed && isIdle ? step : -step));
    gfx.visible = gfx.alpha > 0;
    if (!gfx.visible) return;

    this.time += dt;
    const { waterBoundaryY } = this.config.environment;
    const nearness = (this.place.y - waterBoundaryY) / (1 - waterBoundaryY);
    gfx.position.set(this.place.x * width, this.place.y * height);
    gfx.scale.set(
      getRenderScale(width) *
        (0.75 + 0.6 * nearness) *
        (1 + 0.05 * Math.sin(this.time * 4)),
    );
  }

  destroy(): void {
    this.gfx.destroy();
  }

  private move(dt: number): void {
    if (this.held.size === 0) return;
    this.heldSec += dt;
    const gain = Math.min(1, this.heldSec / SPEED.gainSec);
    const speed = SPEED.start + (1 - SPEED.start) * gain;

    let dx = 0;
    let dy = 0;
    for (const code of this.held) {
      dx += STEPS[code][0];
      dy += STEPS[code][1];
    }
    // One by one: along the edge of the water the aim goes on.
    this.go(Math.sign(dx) * SPEED.x * speed * dt, 0);
    this.go(0, Math.sign(dy) * SPEED.y * speed * dt);
  }

  private go(dx: number, dy: number): void {
    const { allowedCastArea, environment } = this.config;
    const x = Math.max(PAD.x, Math.min(1 - PAD.x, this.place.x + dx));
    const y = Math.max(
      environment.waterBoundaryY + PAD.top,
      Math.min(PAD.bottom, this.place.y + dy),
    );
    const isWater = validateCast(
      { x, y },
      1,
      1,
      allowedCastArea,
      environment.waterBoundaryY,
    );
    if (isWater) this.place = { x, y };
  }
}
