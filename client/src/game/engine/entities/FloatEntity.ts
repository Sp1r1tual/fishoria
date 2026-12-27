import { Container, Graphics, GraphicsContext, Sprite } from 'pixi.js';

import { createGlowTexture } from '../rendering/glow-texture';

type WaveHandlerType = (x: number, y: number, strength: number) => void;

interface IFloatState {
  x: number;
  y: number;
  scale: number;
  isBite: boolean;
  interest: number;
  isLoose: boolean;
  timeSinceCast: number;
  time: number;
}

const BODY_RADIUS = 5.8;
const STEM_WIDTH = 2.5;
const STEM = [
  { from: 5.8, to: 7.8, color: 0x333333, width: 1.2 },
  { from: 7.8, to: 17.8, color: 0xf7f7f2, width: 1 },
  { from: 17.8, to: 19.8, color: 0x101010, width: 1 },
  { from: 19.8, to: 27.8, color: 0xff5a00, width: 1.1 },
  { from: 27.8, to: 31.8, color: 0xffd000, width: 1.3 },
];
const TIP = { at: 31.8, radius: 3.2, color: 0xff2412 };
const KNOT = 7;
const REACH = 60;

/** At night there is a little chemical light on the tip. */
const LIGHT = { color: [30, 230, 80], size: 34, sunkAlpha: 0.3 } as const;

const UNDERWATER_ALPHA = 0.32;
const MIRROR_ALPHA = 0.55;

const LYING_TILT = -Math.PI / 2.1;
const FOLLOW_PER_SEC = 16;
const WAVE_SPEED = 26;
const WAVE_PAUSE_SEC = 0.38;

/** Bright paint gives back more light than anything around it. */
const getPaintTint = (tint: number): number =>
  ((tint >> 1) & 0x7f7f7f) + ((tint >> 2) & 0x3f3f3f) + 0x404040;

const createFloatContext = (): GraphicsContext => {
  const context = new GraphicsContext()
    // A dark edge parts it from bright water.
    .circle(0, 0, BODY_RADIUS + 0.9)
    .fill({ color: 0x0b1218, alpha: 0.45 })
    .circle(0, 0, BODY_RADIUS)
    .fill(0xf4f4f2)
    .arc(0, 0, BODY_RADIUS, 0, Math.PI)
    .fill(0xd81414);
  // The side away from the light, in three steps.
  for (const [x, radius] of [
    [1.5, 0.74],
    [2.3, 0.56],
    [3.1, 0.38],
  ]) {
    context
      .circle(x, x * 0.35, BODY_RADIUS * radius)
      .fill({ color: 0x1a1020, alpha: 0.13 });
  }
  context
    .ellipse(-2, -2.3, BODY_RADIUS * 0.34, BODY_RADIUS * 0.26)
    .fill({ color: 0xffffff, alpha: 0.75 })
    .moveTo(0, -BODY_RADIUS)
    .lineTo(0, -TIP.at)
    .stroke({ width: STEM_WIDTH + 1.5, color: 0x0b1218, alpha: 0.4 })
    .circle(0, -TIP.at, TIP.radius + 0.7)
    .fill({ color: 0x0b1218, alpha: 0.35 });
  for (const { from, to, color, width } of STEM) {
    context
      .moveTo(0, -from)
      .lineTo(0, -to)
      .stroke({ width: STEM_WIDTH * width, color });
  }
  return context
    .circle(0, -TIP.at, TIP.radius)
    .fill(TIP.color)
    .circle(-0.9, -TIP.at - 1, TIP.radius * 0.36)
    .fill({ color: 0xffffff, alpha: 0.55 });
};

function getPose(state: IFloatState): { sink: number; tilt: number } {
  const { isBite, interest, isLoose, timeSinceCast, time } = state;

  const landing = timeSinceCast < 1.8 ? Math.exp(-timeSinceCast * 3.4) : 0;
  const splash = Math.sin(timeSinceCast * 11) * 17 * landing;
  const wobble = Math.cos(timeSinceCast * 8) * 0.55 * landing;

  if (isBite) {
    const jerk = Math.sin(time * 6.5) + Math.sin(time * 10.3);
    return {
      sink: 11 + jerk * 3.5,
      tilt: 0.16 * Math.sin(time * 2.7) + 0.05 * jerk,
    };
  }

  const play = interest > 0.15 ? Math.sin(time * 3) * interest : 0;
  if (isLoose) {
    return {
      sink: splash + play * 2,
      tilt: LYING_TILT * (1 - landing) + play * 0.3,
    };
  }
  const rock = Math.sin(time * 1.7) + 0.6 * Math.sin(time * 2.9);
  return {
    sink: splash + Math.max(0, play * 14) + rock * 0.5,
    tilt: wobble + 0.1 * Math.sin(time * 0.3) + rock * 0.025 + play * 0.12,
  };
}

export class FloatEntity {
  readonly knot = { x: 0, y: 0 };
  private readonly context = createFloatContext();
  private readonly onWave: WaveHandlerType;
  private readonly body = new Container();
  private readonly mirror = new Container();
  private readonly parts: { over: Graphics; under: Graphics; seen: Graphics };
  private readonly glow = createGlowTexture(LIGHT.color);
  private readonly lamp: Sprite;
  private readonly lampSeen: Sprite;
  private sink = 0;
  private tilt = 0;
  private wavePause = 0;

  constructor(parent: Container, water: Container, onWave: WaveHandlerType) {
    this.onWave = onWave;
    const add = (to: Container, isOver: boolean, alpha: number): Graphics => {
      const picture = new Graphics(this.context);
      const side = new Graphics()
        .rect(-REACH, isOver ? -REACH : 0, REACH * 2, REACH)
        .fill(0xffffff);
      picture.mask = side;
      picture.alpha = alpha;
      to.addChild(side, picture);
      return picture;
    };
    this.parts = {
      under: add(this.body, false, UNDERWATER_ALPHA),
      over: add(this.body, true, 1),
      seen: add(this.mirror, false, MIRROR_ALPHA),
    };
    const addLamp = (to: Container): Sprite => {
      const lamp = new Sprite({ texture: this.glow, anchor: 0.5 });
      lamp.setSize(LIGHT.size);
      to.addChild(lamp);
      return lamp;
    };
    this.lamp = addLamp(this.body);
    this.lampSeen = addLamp(this.mirror);
    this.body.visible = false;
    this.mirror.visible = false;
    parent.addChild(this.body);
    water.addChild(this.mirror);
  }

  /** `night` is how dark it is, 0–1. */
  update(
    state: IFloatState | null,
    dt: number,
    tint: number,
    night: number,
  ): void {
    const wasVisible = this.body.visible;
    this.body.visible = state !== null;
    this.mirror.visible = state !== null;
    if (!state) return;

    const { x, y, scale } = state;
    const pose = getPose(state);
    const follow = wasVisible ? 1 - Math.exp(-dt * FOLLOW_PER_SEC) : 1;
    const step = (pose.sink - this.sink) * follow;
    this.sink += step;
    this.tilt += (pose.tilt - this.tilt) * follow;

    this.wavePause -= dt;
    const speed = wasVisible && dt > 0 ? Math.abs(step / dt) : 0;
    if (speed > WAVE_SPEED && this.wavePause <= 0) {
      this.wavePause = WAVE_PAUSE_SEC;
      this.onWave(x, y, Math.min(0.35, 0.08 + speed * 0.0016));
    }

    this.body.position.set(x, y);
    this.body.scale.set(scale);
    this.mirror.position.set(x, y);
    this.mirror.scale.set(scale);
    this.mirror.tint = tint;

    const { over, under, seen } = this.parts;
    for (const picture of [over, under]) {
      picture.y = this.sink;
      picture.rotation = this.tilt;
      picture.tint = getPaintTint(tint);
    }
    seen.y = -this.sink;
    seen.rotation = -this.tilt;
    seen.scale.y = -1;

    const tipX = Math.sin(this.tilt) * TIP.at;
    const tipY = this.sink - Math.cos(this.tilt) * TIP.at;
    this.lamp.position.set(tipX, tipY);
    this.lampSeen.position.set(tipX, -tipY);
    this.lamp.alpha = night * (tipY < 0 ? 1 : LIGHT.sunkAlpha);
    this.lampSeen.alpha = tipY < 0 ? night : 0;

    const knotY = this.sink - Math.cos(this.tilt) * KNOT;
    this.knot.x = x + Math.sin(this.tilt) * KNOT * scale;
    this.knot.y = y + Math.min(0, knotY) * scale;
  }

  destroy(): void {
    this.body.destroy({ children: true });
    this.mirror.destroy({ children: true });
    this.context.destroy();
    this.glow.destroy(true);
  }
}
