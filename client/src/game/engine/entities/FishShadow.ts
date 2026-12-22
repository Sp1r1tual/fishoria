import { Container, Graphics } from 'pixi.js';

interface IFishShadowState {
  /** The mouth: where the line ends. */
  x: number;
  y: number;
  weight: number;
  /** 1 – the far edge of the water, 0 – the shore. */
  shoreDistance: number;
  runPower: number;
  runAngle: number;
  scale: number;
}

/** Half-width of the body from the mouth to the tail, by its length. */
const BODY = [0, 0.09, 0.14, 0.16, 0.155, 0.135, 0.1, 0.065, 0.035, 0.022];
const COLOR = 0x06141a;
const FADE_PER_SEC = 2.5;
/** Water is seen at an angle: everything lying in it is flattened. */
const FLATTEN = 0.55;
const TO_SHORE = Math.PI / 2;

/**
 * The dark back of the hooked fish under the surface. It shows how big the
 * fish is and where it goes, the clearer the closer it comes.
 */
export class FishShadow {
  private container: Container;
  private gfx: Graphics;
  private alpha = 0;
  private angle = -Math.PI / 2;
  private swimPhase = 0;
  private last: IFishShadowState | null = null;

  constructor(parent: Container) {
    this.container = new Container();
    this.container.scale.y = FLATTEN;
    this.gfx = new Graphics();
    this.container.addChild(this.gfx);
    parent.addChild(this.container);
  }

  /** Without a state the fish is gone: landed, or off the hook and away. */
  update(state: IFishShadowState | null, gotAway: boolean, dt: number): void {
    if (state && !this.last) this.angle = state.runAngle;
    const fish = state ?? this.last;
    if (!fish) return;
    if (!state && !gotAway) {
      this.hide();
      return;
    }

    const targetAlpha = state ? 0.4 - 0.26 * fish.shoreDistance : 0;
    const step = FADE_PER_SEC * 0.4 * dt;
    this.alpha += Math.max(-step, Math.min(step, targetAlpha - this.alpha));

    if (!state) {
      fish.runPower = 1;
      fish.x += Math.cos(fish.runAngle) * 90 * fish.scale * dt;
      fish.y += Math.sin(fish.runAngle) * 60 * fish.scale * dt;
      if (this.alpha <= 0.01) {
        this.hide();
        return;
      }
    }

    // The line pulls the head to the shore, a run turns it where it goes.
    const targetAngle = fish.runPower > 0.25 ? fish.runAngle : TO_SHORE;
    const turn = Math.atan2(
      Math.sin(targetAngle - this.angle),
      Math.cos(targetAngle - this.angle),
    );
    this.angle += turn * Math.min(1, dt * 6);
    this.swimPhase += dt * (7 + fish.runPower * 16);

    this.container.position.set(fish.x, fish.y);
    this.gfx.rotation = this.angle;
    this.gfx.alpha = this.alpha;
    this.draw((22 + 34 * Math.cbrt(fish.weight)) * fish.scale, fish.runPower);

    this.last = state ? { ...state } : fish;
  }

  private hide(): void {
    this.last = null;
    this.alpha = 0;
    this.gfx.clear();
  }

  private draw(length: number, runPower: number): void {
    const swing = 0.07 + 0.06 * runPower;
    // The body bends in a wave that grows to the tail.
    const bend = (t: number) =>
      Math.sin(this.swimPhase - t * 3) * swing * t * t * length;

    const points: number[] = [];
    BODY.forEach((half, i) => {
      const t = i / (BODY.length - 1);
      points.push(-t * length, bend(t) - half * length);
    });
    for (let i = BODY.length - 1; i >= 0; i--) {
      const t = i / (BODY.length - 1);
      points.push(-t * length, bend(t) + BODY[i] * length);
    }

    const tailY = bend(1);
    const tipY = bend(1.2);
    this.gfx.clear();
    this.gfx.poly(points);
    this.gfx.fill({ color: COLOR });
    this.gfx.poly([
      -0.97 * length,
      tailY,
      -1.24 * length,
      tipY - 0.15 * length,
      -1.16 * length,
      tipY,
      -1.24 * length,
      tipY + 0.15 * length,
    ]);
    this.gfx.fill({ color: COLOR });
  }

  destroy(): void {
    this.container.destroy({ children: true });
  }
}
