import { Container, Sprite, type Texture } from 'pixi.js';

import type { DriftType } from '@/common/types';

import { randomIn, type RangeType } from '@/game/utils/random';
import { isMobile } from '@/game/utils/ScreenUtils';

import { createDriftTextures, DRIFT_CELL } from '../rendering/drift-textures';
import { destroySpriteSheet, smoothstep } from '../rendering/sprite-sheet';

interface IHabits {
  count: number;
  pauseSec: RangeType;
  /** All of it in px on a screen of the usual size, near the player. */
  size: RangeType;
  fall: RangeType;
  /** To the left: the clouds and the rain go there, too. */
  wind: RangeType;
  sway: number;
  /** How flat it can turn to the eye: a ball looks the same from all sides. */
  tumble: number;
  floatSec: RangeType;
  opacity: number;
}

const HABITS: Record<DriftType, IHabits> = {
  leaves: {
    count: 6,
    pauseSec: [4, 11],
    size: [15, 23],
    fall: [46, 78],
    wind: [-34, -8],
    sway: 26,
    tumble: 1,
    floatSec: [16, 34],
    opacity: 1,
  },
  fluff: {
    count: 7,
    pauseSec: [1.6, 5],
    size: [9, 16],
    fall: [7, 19],
    wind: [-58, -24],
    sway: 13,
    tumble: 0,
    floatSec: [5, 11],
    opacity: 0.85,
  },
};

const PHONE_SHARE = 0.6;
const REFERENCE_HEIGHT = 760;
/** Where they come down: 0 is the far shore, 1 is the near one. */
const LANDING: RangeType = [0.3, 1.02];
const APPEAR_SEC = 1.2;
/** So far from the picture nothing of them is seen, px. */
const OUTSIDE = 30;
const SINK_SEC = 3;
/** The water is seen from low over it, so all that lies on it is flat. */
const FLATTEN = 0.36;
/** None comes down on the float, and one that flies by melts before it. */
const CLEAR_RADIUS = 70;

interface IPiece {
  view: Container;
  shadow: Sprite;
  sprite: Sprite;
  isActive: boolean;
  isFloating: boolean;
  x: number;
  y: number;
  landingY: number;
  near: number;
  size: number;
  fall: number;
  wind: number;
  turn: number;
  phase: number;
  age: number;
  floatLeft: number;
}

export interface IDriftScene {
  width: number;
  height: number;
  shoreY: number;
  rig: { x: number; y: number } | null;
}

/** Leaves and seeds in the wind: they come down and float on the water. */
export class DriftEffect {
  private readonly habits: IHabits;
  private readonly container = new Container();
  private readonly textures: Texture[];
  private readonly pieces: IPiece[];
  private readonly onLanding: (x: number, y: number) => void;
  private pause = 0;
  private time = 0;

  constructor(
    parent: Container,
    kind: DriftType,
    width: number,
    onLanding: (x: number, y: number) => void,
  ) {
    this.habits = HABITS[kind];
    this.onLanding = onLanding;
    this.textures = createDriftTextures(kind);
    const count = Math.round(
      this.habits.count * (isMobile(width) ? PHONE_SHARE : 1),
    );
    this.pieces = Array.from({ length: count }, () => {
      const view = new Container({ visible: false });
      const shadow = new Sprite({ anchor: 0.5, tint: 0x0a1014, alpha: 0.35 });
      const sprite = new Sprite({ anchor: 0.5 });
      view.addChild(shadow, sprite);
      this.container.addChild(view);
      return {
        view,
        shadow,
        sprite,
        isActive: false,
        isFloating: false,
        x: 0,
        y: 0,
        landingY: 0,
        near: 0,
        size: 0,
        fall: 0,
        wind: 0,
        turn: 0,
        phase: 0,
        age: 0,
        floatLeft: 0,
      };
    });
    parent.addChild(this.container);
  }

  update(dt: number, scene: IDriftScene, canFly: boolean, tint: number): void {
    this.time += dt;
    this.pause -= dt;
    if (canFly && this.pause <= 0) {
      this.pause = randomIn(this.habits.pauseSec);
      this.launch(scene);
    }

    this.container.tint = tint;
    for (const piece of this.pieces) {
      if (!piece.isActive) continue;
      this.move(piece, dt);
      const { rig } = scene;
      if (!rig) continue;
      const away = Math.hypot(piece.x - rig.x, piece.y - rig.y);
      piece.view.alpha *= smoothstep(CLEAR_RADIUS * 0.45, CLEAR_RADIUS, away);
    }
  }

  private launch({ width, height, shoreY, rig }: IDriftScene): void {
    const piece = this.pieces.find(({ isActive }) => !isActive);
    if (!piece) return;

    const { size, fall, wind, floatSec } = this.habits;
    const scale = height / REFERENCE_HEIGHT;
    const near = randomIn(LANDING);
    const landingY = shoreY + (height - shoreY) * near;
    piece.near = near;
    piece.size = randomIn(size) * scale * (0.3 + 0.7 * near);
    piece.fall = randomIn(fall) * scale * (0.45 + 0.55 * near);
    piece.wind = randomIn(wind) * scale * (0.45 + 0.55 * near);
    piece.landingY = landingY;

    let landingX = Math.random() * width;
    if (rig && Math.hypot(rig.x - landingX, rig.y - landingY) < CLEAR_RADIUS) {
      landingX += CLEAR_RADIUS * (landingX < width / 2 ? 2 : -2);
    }
    // From over the picture, or from its windward side.
    const fallSec =
      (Math.min(1, near) * height * randomIn([0.6, 1])) / piece.fall;
    const sideSec = (landingX - width - OUTSIDE) / piece.wind;
    const flightSec = Math.min(fallSec, sideSec);
    piece.x = landingX - piece.wind * flightSec;
    piece.y = landingY - piece.fall * flightSec;
    piece.turn = (Math.random() - 0.5) * 2.4;
    piece.phase = Math.random() * 100;
    piece.age = 0;
    piece.floatLeft = randomIn(floatSec);
    piece.isFloating = false;
    piece.isActive = true;

    const texture =
      this.textures[Math.floor(Math.random() * this.textures.length)];
    piece.sprite.texture = texture;
    piece.shadow.texture = texture;
    piece.shadow.visible = false;
    piece.view.visible = true;
  }

  private move(piece: IPiece, dt: number): void {
    piece.age += dt;
    if (piece.isFloating) this.float(piece, dt);
    else this.flutter(piece, dt);

    if (piece.x < -OUTSIDE) {
      piece.isActive = false;
      piece.view.visible = false;
    }
  }

  private flutter(piece: IPiece, dt: number): void {
    const { sprite, view, near, phase, age } = piece;
    const { sway, tumble, opacity } = this.habits;
    // It slides to one side, stops, and slides back.
    const swing = Math.sin(age * 2.1 + phase);
    const speed = 1 + 0.5 * tumble * Math.cos((age * 2.1 + phase) * 2);
    piece.y += piece.fall * speed * dt;
    piece.x += (piece.wind + swing * sway * (0.4 + 0.6 * near)) * dt;

    const scale = piece.size / DRIFT_CELL;
    const roll = Math.sin(age * 3.3 + phase * 1.7);
    sprite.rotation = phase + age * piece.turn + swing * 0.5 * tumble;
    sprite.scale.set(
      scale * (1 - tumble * 0.75 * Math.abs(roll)),
      scale * (1 - tumble * 0.25 * Math.abs(swing)),
    );
    view.scale.set(1);
    view.position.set(piece.x, piece.y);
    view.alpha = opacity * Math.min(1, age / APPEAR_SEC);

    if (piece.y < piece.landingY) return;
    piece.isFloating = true;
    piece.y = piece.landingY;
    piece.age = 0;
    piece.shadow.visible = tumble > 0;
    this.onLanding(piece.x, piece.y);
  }

  private float(piece: IPiece, dt: number): void {
    const { sprite, shadow, view, near, phase, age } = piece;
    piece.floatLeft -= dt;
    piece.x += piece.wind * 0.12 * dt;

    const scale = piece.size / DRIFT_CELL;
    const settled = smoothstep(0, 0.35, age);
    const angle = phase + piece.turn * 0.12 * age;
    for (const part of [sprite, shadow]) {
      part.rotation = angle;
      part.scale.set(scale);
    }
    shadow.position.set(0, piece.size * 0.16);
    view.scale.set(1, 1 - (1 - FLATTEN) * settled);
    const bob = Math.sin(this.time * 1.6 + phase) * 0.9 * near;
    view.position.set(piece.x, piece.y + bob);
    view.alpha =
      this.habits.opacity *
      Math.min(1, Math.max(0, piece.floatLeft) / SINK_SEC);
    if (piece.floatLeft > 0) return;
    piece.isActive = false;
    view.visible = false;
  }

  clear(): void {
    for (const piece of this.pieces) {
      piece.isActive = false;
      piece.view.visible = false;
    }
  }

  destroy(): void {
    this.container.destroy({ children: true });
    destroySpriteSheet(this.textures);
  }
}
