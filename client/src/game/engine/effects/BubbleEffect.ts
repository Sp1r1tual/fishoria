import { Container, Sprite, type Texture } from 'pixi.js';

import { randomIn } from '@/game/utils/random';

import {
  BUBBLE_ANCHOR,
  BUBBLE_PICTURE_SIZE,
  createBubbleTexture,
} from '../rendering/bubble-texture';

/** `size` 0–1: from the smallest bubble to the biggest one. */
type BurstHandlerType = (x: number, y: number, size: number) => void;

interface IBubble {
  sprite: Sprite;
  x: number;
  y: number;
  drift: number;
  /** Radius, px at the near shore. */
  radius: number;
  /** Seconds; below zero – until it comes up. */
  age: number;
  life: number;
  perspectiveScale: number;
  isActive: boolean;
}

const POOL_SIZE = 64;
/** Most of the bubbles are small. */
const RADIUS = { min: 1.8, max: 5.2 };
const LIFE_SEC = [0.5, 2.4] as const;
const RISE_SEC = 0.14;
const BURST_SEC = 0.07;
/** They come up around the place, not from one point, px. */
const SPREAD = { x: 32, y: 14 };

/** Bubbles of gas on the water: they come up, drift a little and burst. */
export class BubbleEffect {
  private readonly container = new Container();
  private readonly texture: Texture;
  private readonly pool: IBubble[];
  private readonly onBurst: BurstHandlerType;
  private time = 0;

  constructor(parent: Container, onBurst: BurstHandlerType) {
    this.onBurst = onBurst;
    this.texture = createBubbleTexture();
    this.pool = Array.from({ length: POOL_SIZE }, () => {
      const sprite = new Sprite({
        texture: this.texture,
        anchor: BUBBLE_ANCHOR,
        visible: false,
      });
      this.container.addChild(sprite);
      return {
        sprite,
        x: 0,
        y: 0,
        drift: 0,
        radius: 0,
        age: 0,
        life: 0,
        perspectiveScale: 1,
        isActive: false,
      };
    });
    parent.addChild(this.container);
  }

  /** The bubbles come up one after another. */
  spawn(x: number, y: number, amount = 3, perspectiveScale = 1): void {
    const free = this.pool.filter(({ isActive }) => !isActive);
    let delay = 0;
    for (const bubble of free.slice(0, amount)) {
      const size = Math.pow(Math.random(), 2);
      bubble.x = x + (Math.random() - 0.5) * SPREAD.x * perspectiveScale;
      bubble.y = y + (Math.random() - 0.5) * SPREAD.y * perspectiveScale;
      bubble.drift = (Math.random() - 0.5) * 9;
      bubble.radius = RADIUS.min + (RADIUS.max - RADIUS.min) * size;
      bubble.age = -delay;
      bubble.life = randomIn(LIFE_SEC);
      bubble.perspectiveScale = perspectiveScale;
      bubble.isActive = true;
      delay += 0.08 + Math.random() * 0.4;
    }
  }

  /** `tint`: the light over the lake. */
  update(dt: number, scale: number, tint: number): void {
    this.time += dt;
    for (const bubble of this.pool) {
      if (bubble.isActive) this.updateBubble(bubble, dt, scale, tint);
    }
  }

  private updateBubble(
    bubble: IBubble,
    dt: number,
    scale: number,
    tint: number,
  ): void {
    const { sprite, radius, life, perspectiveScale } = bubble;
    const wasWhole = bubble.age < life;
    bubble.age += dt;
    const { age } = bubble;
    sprite.visible = age > 0;
    if (age <= 0) return;

    const size = radius * perspectiveScale * scale;
    if (wasWhole && age >= life) {
      const share = (radius - RADIUS.min) / (RADIUS.max - RADIUS.min);
      this.onBurst(bubble.x, bubble.y, share);
    }
    const burst = Math.max(0, (age - life) / BURST_SEC);
    if (burst >= 1) {
      bubble.isActive = false;
      sprite.visible = false;
      return;
    }

    // It pops up a little higher than it will lie, then rides on the waves.
    const rise = Math.min(1, age / RISE_SEC);
    const pop = rise * (1 + 0.5 * Math.sin(Math.PI * rise)) * (1 + burst * 0.4);
    const sway = Math.sin(this.time * 2.2 + bubble.x * 0.05) * 0.6;

    bubble.x += bubble.drift * perspectiveScale * dt;
    sprite.position.set(bubble.x, bubble.y + sway * perspectiveScale);
    sprite.setSize(size * BUBBLE_PICTURE_SIZE * pop);
    sprite.alpha = 0.9 * (1 - burst);
    sprite.tint = tint;
  }

  destroy(): void {
    this.container.destroy({ children: true });
    this.texture.destroy(true);
  }
}
