import { Container, Sprite, type Texture } from 'pixi.js';

import type { BirdType } from '@/common/types';

import { randomIn } from '@/game/utils/random';

import {
  BirdFlock,
  MAX_BIRDS,
  type IBird,
  type IBirdScene,
} from '../entities/BirdFlock';
import { createBirdTextures } from '../rendering/bird-textures';
import { destroySpriteSheet, smoothstep } from '../rendering/sprite-sheet';

const FIRST_PAUSE_SEC = [6, 18] as const;
const PAUSE_SEC = [28, 65] as const;
const MAIN_KIND_CHANCE = 0.7;
const FAR_ALPHA = 0.94;

/** Before a bright sky a bird is a little darker, or it would melt there. */
const AGAINST_SKY = { from: 0.55, to: 0.8, light: 0.84 };

/** A little nearer to the full light: they fly high, and it is lighter there. */
const getHighTint = (tint: number): number =>
  ((tint >> 1) & 0x7f7f7f) + ((tint >> 2) & 0x3f3f3f) + 0x404040;

interface IBirdSprites {
  bird: Sprite;
  reflection: Sprite;
}

export class BirdsEffect {
  private readonly kinds: readonly BirdType[];
  private readonly textures = new Map<BirdType, Texture[]>();
  private readonly container = new Container();
  private readonly reflections = new Container();
  private readonly sprites: IBirdSprites[];
  private readonly onSkim: (x: number, y: number, scale: number) => void;
  private readonly getBrightness: (x: number, y: number) => number;
  private flock: BirdFlock | null = null;
  private pause = randomIn(FIRST_PAUSE_SEC);

  constructor(
    sky: Container,
    water: Container,
    kinds: readonly BirdType[],
    onSkim: (x: number, y: number, scale: number) => void,
    getBrightness: (x: number, y: number) => number,
  ) {
    this.getBrightness = getBrightness;
    this.kinds = kinds;
    this.onSkim = onSkim;
    for (const kind of kinds) this.textures.set(kind, createBirdTextures(kind));

    this.sprites = Array.from({ length: MAX_BIRDS }, () => {
      const bird = new Sprite({ anchor: 0.5, visible: false });
      const reflection = new Sprite({ anchor: 0.5, visible: false });
      this.container.addChild(bird);
      this.reflections.addChild(reflection);
      return { bird, reflection };
    });
    sky.addChild(this.container);
    water.addChild(this.reflections);
  }

  update(dt: number, scene: IBirdScene, canFly: boolean, tint: number): void {
    if (!this.flock) {
      if (!canFly || !this.kinds.length) return;
      this.pause -= dt;
      if (this.pause <= 0) this.launch(this.chooseKind(), scene);
      return;
    }

    const { flock } = this;
    flock.update(dt, (x, y) => this.onSkim(x, y, flock.scale));
    if (flock.isGone) {
      this.clear();
      return;
    }
    this.container.tint = getHighTint(tint);
    this.reflections.tint = tint;
    flock.birds.forEach((bird, i) => this.draw(this.sprites[i], bird, flock));
  }

  launch(kind: BirdType, scene: IBirdScene): void {
    this.clear();
    this.flock = new BirdFlock(kind, scene);
    this.flock.birds.forEach((_, i) => {
      this.sprites[i].bird.visible = true;
      this.sprites[i].reflection.visible = true;
    });
  }

  private chooseKind(): BirdType {
    const [main, ...others] = this.kinds;
    if (!others.length || Math.random() < MAIN_KIND_CHANCE) return main;
    return others[Math.floor(Math.random() * others.length)];
  }

  private draw(
    { bird, reflection }: IBirdSprites,
    { x, y, groundY, pitch, frame }: IBird,
    { type, scale, direction, nearness }: BirdFlock,
  ): void {
    const texture = this.textures.get(type)?.[frame];
    if (!texture) return;
    const alpha = FAR_ALPHA + (1 - FAR_ALPHA) * nearness;

    bird.texture = texture;
    bird.position.set(x, y);
    bird.scale.set(scale * direction, scale);
    bird.rotation = pitch * direction;
    bird.alpha = alpha;
    const against = smoothstep(
      AGAINST_SKY.from,
      AGAINST_SKY.to,
      this.getBrightness(x, y),
    );
    const light = Math.round(255 * (1 - (1 - AGAINST_SKY.light) * against));
    bird.tint = (light << 16) | (light << 8) | light;

    reflection.texture = texture;
    reflection.position.set(x, 2 * groundY - y);
    reflection.scale.set(scale * direction, -scale);
    reflection.rotation = -pitch * direction;
    reflection.alpha = alpha;
  }

  clear(): void {
    this.flock = null;
    this.pause = randomIn(PAUSE_SEC);
    for (const { bird, reflection } of this.sprites) {
      bird.visible = false;
      reflection.visible = false;
    }
  }

  destroy(): void {
    this.container.destroy({ children: true });
    this.reflections.destroy({ children: true });
    this.textures.forEach(destroySpriteSheet);
  }
}
