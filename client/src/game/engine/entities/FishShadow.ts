import { Container, MeshSimple, type Texture } from 'pixi.js';

import {
  createFishShadowTexture,
  SHADOW_HALF_WIDTH,
  SHADOW_LENGTH,
} from '../rendering/fish-shadow-texture';
import { createStripIndices } from '../rendering/strip';

interface IFishShadowState {
  x: number;
  y: number;
  weight: number;
  shoreDistance: number;
  runPower: number;
  heading: number;
  scale: number;
}

const ALPHA = { near: 0.44, far: 0.38 };
const DEEP_ALPHA = 0.8;
const FADE_PER_SEC = 0.7;
const FLATTEN = 0.55;

const ROWS = 14;

export class FishShadow {
  private readonly container = new Container();
  private readonly texture: Texture;
  private readonly mesh: MeshSimple;
  private alpha = 0;
  private angle = 0;
  private swimPhase = 0;
  private last: IFishShadowState | null = null;

  constructor(parent: Container) {
    this.texture = createFishShadowTexture();
    const rows = Array.from({ length: ROWS }, (_, row) => row);
    this.mesh = new MeshSimple({
      texture: this.texture,
      vertices: new Float32Array(ROWS * 4),
      uvs: new Float32Array(
        rows.flatMap((row) => [row / (ROWS - 1), 0, row / (ROWS - 1), 1]),
      ),
      indices: createStripIndices(ROWS),
    });
    this.container.scale.y = FLATTEN;
    this.container.visible = false;
    this.container.addChild(this.mesh);
    parent.addChild(this.container);
  }

  update(
    state: IFishShadowState | null,
    gotAway: boolean,
    dt: number,
    tint: number,
  ): void {
    if (state && !this.last) this.angle = state.heading;
    const fish = state ?? this.last;
    if (!fish) return;
    if (!state && !gotAway) {
      this.hide();
      return;
    }

    if (!state) {
      fish.runPower = 1;
      fish.x += Math.cos(fish.heading) * 90 * fish.scale * dt;
      fish.y += Math.sin(fish.heading) * 60 * fish.scale * dt;
    }

    const seen = ALPHA.near + (ALPHA.far - ALPHA.near) * fish.shoreDistance;
    const targetAlpha = state
      ? seen * (DEEP_ALPHA + (1 - DEEP_ALPHA) * fish.runPower)
      : 0;
    const step = FADE_PER_SEC * dt;
    this.alpha += Math.max(-step, Math.min(step, targetAlpha - this.alpha));
    if (!state && this.alpha <= 0.01) {
      this.hide();
      return;
    }

    const turn = Math.atan2(
      Math.sin(fish.heading - this.angle),
      Math.cos(fish.heading - this.angle),
    );
    this.angle += turn * Math.min(1, dt * (2.5 + fish.runPower * 5));
    this.swimPhase += dt * (4 + fish.runPower * 17);

    this.container.visible = true;
    this.container.position.set(fish.x, fish.y);
    this.mesh.rotation = this.angle;
    this.mesh.alpha = this.alpha;
    this.mesh.tint = tint;
    this.bend((22 + 34 * Math.cbrt(fish.weight)) * fish.scale, fish.runPower);

    this.last = state ? { ...state } : fish;
  }

  private hide(): void {
    this.last = null;
    this.alpha = 0;
    this.container.visible = false;
  }

  private bend(length: number, runPower: number): void {
    const swing = 0.07 + 0.06 * runPower;
    const half = SHADOW_HALF_WIDTH * length;
    const { data } = this.mesh.geometry.getBuffer('aPosition');

    for (let row = 0; row < ROWS; row++) {
      const t = (row / (ROWS - 1)) * SHADOW_LENGTH;
      const x = -t * length;
      const y = Math.sin(this.swimPhase - t * 3) * swing * t * t * length;
      data[row * 4] = x;
      data[row * 4 + 1] = y - half;
      data[row * 4 + 2] = x;
      data[row * 4 + 3] = y + half;
    }
  }

  destroy(): void {
    const { geometry } = this.mesh;
    this.container.destroy({ children: true });
    geometry.destroy(true);
    this.texture.destroy(true);
  }
}
