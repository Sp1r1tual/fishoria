import { Container, Graphics, GraphicsContext } from 'pixi.js';

/** `strength` as in BackgroundRenderer. */
type WaveHandlerType = (x: number, y: number, strength: number) => void;

interface IFloatState {
  /** Its place on the water, px. */
  x: number;
  y: number;
  scale: number;
  isBite: boolean;
  /** 0–1: how much a fish plays with the bait. */
  interest: number;
  /** The tackle lies on the bottom: nothing holds the float upright. */
  isLoose: boolean;
  timeSinceCast: number;
  time: number;
}

/** All sizes are px at scale 1, from the middle of the body up. */
const BODY_RADIUS = 5.8;
const STEM_WIDTH = 2.5;
const STEM = [
  { from: 5.8, to: 7.8, color: 0x333333, width: 1.2 },
  { from: 7.8, to: 17.8, color: 0xffffff, width: 1 },
  { from: 17.8, to: 19.8, color: 0x000000, width: 1 },
  { from: 19.8, to: 27.8, color: 0xff4400, width: 1 },
  { from: 27.8, to: 31.8, color: 0xffaa00, width: 1.3 },
];
const TIP = { at: 31.8, radius: 3.2, color: 0xff0000 };
/** The line is tied here, between the body and the antenna. */
const KNOT = 7;
/** Longer than the float in any pose. */
const REACH = 60;

/** What is under the water is seen through it. */
const UNDERWATER_ALPHA = 0.32;
/** Against the other reflections: it must not look like a second float. */
const MIRROR_ALPHA = 0.55;

/** Lying on its side, the antenna to the rod. */
const LYING_TILT = -Math.PI / 2.1;
/** How fast it follows the water and the line, per second. */
const FOLLOW_PER_SEC = 16;
/** It sends rings when it goes up or down faster than this, px/s. */
const WAVE_SPEED = 26;
const WAVE_PAUSE_SEC = 0.38;

/** One picture for the float, its underwater part and its reflection. */
const createFloatContext = (): GraphicsContext => {
  const context = new GraphicsContext()
    .circle(0, 0, BODY_RADIUS)
    .fill(0xe6e6e6)
    .arc(0, 0, BODY_RADIUS, 0, Math.PI)
    .fill(0xcc0000)
    .circle(-1, -1.6, BODY_RADIUS * 0.45)
    .fill({ color: 0xffffff, alpha: 0.6 })
    .circle(-2, -2.2, BODY_RADIUS * 0.15)
    .fill({ color: 0xffffff, alpha: 0.9 });
  for (const { from, to, color, width } of STEM) {
    context
      .moveTo(0, -from)
      .lineTo(0, -to)
      .stroke({ width: STEM_WIDTH * width, color });
  }
  return context.circle(0, -TIP.at, TIP.radius).fill(TIP.color);
};

/** Where the float wants to be: `sink` – px under its usual place. */
function getPose(state: IFloatState): { sink: number; tilt: number } {
  const { isBite, interest, isLoose, timeSinceCast, time } = state;

  // It falls in at an angle, goes under, pops up and calms down.
  const landing = timeSinceCast < 1.8 ? Math.exp(-timeSinceCast * 3.4) : 0;
  const splash = Math.sin(timeSinceCast * 11) * 17 * landing;
  const wobble = Math.cos(timeSinceCast * 8) * 0.55 * landing;

  if (isBite) {
    // The fish drags it down by jerks.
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
  // On calm water it rocks a little with every wave.
  const rock = Math.sin(time * 1.7) + 0.6 * Math.sin(time * 2.9);
  return {
    sink: splash + Math.max(0, play * 14) + rock * 0.5,
    tilt: wobble + 0.1 * Math.sin(time * 0.3) + rock * 0.025 + play * 0.12,
  };
}

/** The float on the water, the part of it under the surface and its mirror. */
export class FloatEntity {
  /** Where the line comes to the float, or to the water over it. */
  readonly knot = { x: 0, y: 0 };
  private readonly context = createFloatContext();
  private readonly onWave: WaveHandlerType;
  private readonly body = new Container();
  private readonly mirror = new Container();
  private readonly parts: { over: Graphics; under: Graphics; seen: Graphics };
  private sink = 0;
  private tilt = 0;
  private wavePause = 0;

  /** `water`: what is put there is bent by the waves. */
  constructor(parent: Container, water: Container, onWave: WaveHandlerType) {
    this.onWave = onWave;
    /** A copy of the float that is seen only on one side of the surface. */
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
    this.body.visible = false;
    this.mirror.visible = false;
    parent.addChild(this.body);
    water.addChild(this.mirror);
  }

  /** `tint`: the light over the lake. Without a state there is no float. */
  update(state: IFloatState | null, dt: number, tint: number): void {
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
    }
    seen.y = -this.sink;
    seen.rotation = -this.tilt;
    seen.scale.y = -1;

    // Under the water the line is not seen: it ends at the surface.
    const knotY = this.sink - Math.cos(this.tilt) * KNOT;
    this.knot.x = x + Math.sin(this.tilt) * KNOT * scale;
    this.knot.y = y + Math.min(0, knotY) * scale;
  }

  destroy(): void {
    this.body.destroy({ children: true });
    this.mirror.destroy({ children: true });
    this.context.destroy();
  }
}
