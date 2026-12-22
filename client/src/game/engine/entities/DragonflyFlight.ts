import { randomIn } from '@/game/utils/random';

import { BEAT_FRAMES, REST_FRAMES } from '../rendering/dragonfly-textures';

const FIRST_PAUSE_SEC = [6, 18] as const;
const PAUSE_SEC = [15, 40] as const;
const HOVER_SEC = [0.25, 1.1] as const;
const PERCH_SEC = [8, 24] as const;
/** After a rest it takes one more turn over the water or flies away. */
const STAY_CHANCE = 0.4;
const WATER_VISIT_CHANCE = 0.65;

/** It flies in quick darts, px per second. */
const DART_SPEED = 430;
const ESCAPE_SPEED = 620;
const DART_SEC = { min: 0.16, max: 1.6 };
/** Height at which it hangs over the water before touching it, px. */
const OVER_WATER = 16;
/** The tip of the rod that moves faster than this shakes it off, px/sec. */
const SHAKE_SPEED = 260;

const BEAT_FRAMES_PER_SEC = 40;
const TURN_PER_SEC = 9;
const DROOP_PER_SEC = 1.6;
/** Now and then a resting one lifts its wings for a moment. */
const TWITCH_SEC = [1.8, 5] as const;
const TWITCH_LENGTH_SEC = 0.3;

export interface IDragonflyScene {
  width: number;
  height: number;
  /** Where the water meets the far shore, px. */
  shoreY: number;
  tipX: number;
  tipY: number;
  scale: number;
  /** Dragonflies like it dry and light. */
  canFly: boolean;
  /** Nothing moves the rod: it is safe to sit on. */
  isCalm: boolean;
}

interface IStep {
  kind: 'hover' | 'touch' | 'perch' | 'leave';
  x: number;
  y: number;
}

type StateType = 'away' | 'darting' | 'hovering' | 'perched';

const easeInOut = (t: number): number =>
  t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;

/** Where the dragonfly is and what it does. */
export class DragonflyFlight {
  x = 0;
  y = 0;
  /** 1 looks to the right, -1 to the left; between them it is turning. */
  facing = 1;
  /** Radians, nose up is negative. */
  pitch = 0;
  frame = 0;
  state: StateType = 'away';

  private steps: IStep[] = [];
  private step: IStep | null = null;
  private from = { x: 0, y: 0 };
  private progress = 0;
  private duration = 1;
  private arc = 0;
  private timer = randomIn(FIRST_PAUSE_SEC);
  private heading = 1;
  private time = 0;
  private droop = 0;
  private twitchTimer = 0;

  /** `onTouch`: it has touched the water here. */
  update(
    dt: number,
    scene: IDragonflyScene,
    onTouch: (x: number, y: number) => void,
  ): void {
    if (dt <= 0) return;
    this.time += dt;
    this.timer -= dt;
    if (this.state === 'away') {
      if (scene.canFly && scene.isCalm) {
        if (this.timer <= 0) this.arrive(scene);
      } else {
        this.timer = Math.max(this.timer, 1);
      }
      return;
    }

    if (this.step?.kind !== 'leave' && !this.isHappy(dt, scene))
      this.leave(scene, ESCAPE_SPEED);

    if (this.state === 'darting') this.dart(dt, scene, onTouch);
    else if (this.state === 'hovering') this.hover(dt, scene);
    else if (this.state === 'perched') this.rest(dt, scene);

    this.facing +=
      Math.sign(this.heading - this.facing) *
      Math.min(Math.abs(this.heading - this.facing), TURN_PER_SEC * dt);
  }

  private isHappy(dt: number, scene: IDragonflyScene): boolean {
    if (!scene.canFly) return false;
    const goesToRod = this.step?.kind === 'perch';
    if (!goesToRod) return true;
    if (!scene.isCalm) return false;
    return (
      this.state !== 'perched' ||
      Math.hypot(scene.tipX - this.x, scene.tipY - this.y) <
        SHAKE_SPEED * dt + 2
    );
  }

  private arrive(scene: IDragonflyScene): void {
    const { width, height, tipX } = scene;
    // From the side that is nearer to the rod: it is seen all the way.
    const isLeft = tipX < width / 2;
    this.x = isLeft ? -20 : width + 20;
    this.y = height * randomIn([0.3, 0.6]);
    this.heading = isLeft ? 1 : -1;
    this.facing = this.heading;
    this.planTurn(scene);
    this.next(scene);
  }

  /** A turn around the rod that ends on its tip. */
  private planTurn({
    width,
    height,
    shoreY,
    tipX,
    tipY,
    scale,
  }: IDragonflyScene): void {
    const near = (range: number) =>
      Math.max(
        30,
        Math.min(width - 30, tipX + randomIn([-range, range]) * scale),
      );
    this.steps = [
      {
        kind: 'hover',
        x: near(260),
        y: shoreY + randomIn([-0.1, 0.12]) * height,
      },
    ];

    if (Math.random() < WATER_VISIT_CHANCE) {
      let x = near(220);
      const y = shoreY + (height - shoreY) * randomIn([0.25, 0.5]);
      const over = y - OVER_WATER * scale;
      const way = Math.random() < 0.5 ? 1 : -1;
      const touches = Math.ceil(Math.random() * 3);
      this.steps.push({ kind: 'hover', x, y: over });
      for (let i = 0; i < touches; i++) {
        this.steps.push({ kind: 'touch', x, y });
        x += way * randomIn([10, 26]) * scale;
        this.steps.push({ kind: 'hover', x, y: over });
      }
    }

    this.steps.push(
      {
        kind: 'hover',
        x: tipX + randomIn([-34, 34]) * scale,
        y: tipY - 24 * scale,
      },
      { kind: 'perch', x: tipX, y: tipY },
    );
  }

  private leave(
    { width, height, scale }: IDragonflyScene,
    speed: number,
  ): void {
    const isLeft = this.x < width / 2;
    this.steps = [
      {
        kind: 'leave',
        x: isLeft ? -40 : width + 40,
        y: Math.max(height * 0.1, this.y - height * randomIn([0.05, 0.3])),
      },
    ];
    this.startDart(speed * scale);
  }

  private next(scene: IDragonflyScene): void {
    this.startDart(DART_SPEED * scene.scale);
  }

  private startDart(speed: number): void {
    const step = this.steps.shift();
    if (!step) return;
    const distance = Math.hypot(step.x - this.x, step.y - this.y);
    this.step = step;
    this.from = { x: this.x, y: this.y };
    this.progress = 0;
    this.duration = Math.max(
      DART_SEC.min,
      Math.min(DART_SEC.max, distance / speed),
    );
    this.arc = step.kind === 'touch' ? 0 : distance * randomIn([-0.12, 0.12]);
    this.state = 'darting';
    if (Math.abs(step.x - this.x) > 6) this.heading = step.x > this.x ? 1 : -1;
  }

  private dart(
    dt: number,
    scene: IDragonflyScene,
    onTouch: (x: number, y: number) => void,
  ): void {
    const { step, from } = this;
    if (!step) return;
    this.progress = Math.min(1, this.progress + dt / this.duration);
    // The tip of the rod may move while it flies there.
    const to = step.kind === 'perch' ? { x: scene.tipX, y: scene.tipY } : step;
    const t = easeInOut(this.progress);
    this.x = from.x + (to.x - from.x) * t;
    this.y = from.y + (to.y - from.y) * t + Math.sin(t * Math.PI) * this.arc;

    // Nose down to speed up, nose up to brake.
    const slope = Math.atan2(to.y - from.y, Math.abs(to.x - from.x) + 20);
    const push = Math.cos(this.progress * Math.PI) * 0.22;
    this.lean(slope * 0.35 + push, dt);
    this.beat();
    if (this.progress < 1) return;

    if (step.kind === 'leave') {
      this.state = 'away';
      this.step = null;
      this.timer = randomIn(PAUSE_SEC);
    } else if (step.kind === 'touch') {
      onTouch(this.x, this.y);
      this.next(scene);
    } else if (step.kind === 'hover') {
      this.state = 'hovering';
      this.from = { x: this.x, y: this.y };
      this.time = 0;
      this.timer = randomIn(HOVER_SEC);
    } else {
      this.state = 'perched';
      this.timer = randomIn(PERCH_SEC);
      this.droop = 0;
      this.twitchTimer = randomIn(TWITCH_SEC);
    }
  }

  /** Hangs in the air, hardly moving. */
  private hover(dt: number, scene: IDragonflyScene): void {
    this.x = this.from.x + Math.sin(this.time * 5.3) * 1.6 * scene.scale;
    this.y = this.from.y + Math.sin(this.time * 7.9) * 1.8 * scene.scale;
    this.lean(-0.08, dt);
    this.beat();
    if (this.timer <= 0) this.next(scene);
  }

  private rest(dt: number, scene: IDragonflyScene): void {
    this.x = scene.tipX;
    this.y = scene.tipY;
    this.lean(-0.1 + Math.sin(this.time * 1.4) * 0.02, dt);

    this.twitchTimer -= dt;
    if (this.twitchTimer < -TWITCH_LENGTH_SEC)
      this.twitchTimer = randomIn(TWITCH_SEC);
    const isTwitching = this.twitchTimer < 0;
    this.droop = Math.max(
      0,
      Math.min(1, this.droop + (isTwitching ? -5 : DROOP_PER_SEC) * dt),
    );
    this.frame = BEAT_FRAMES + Math.round(this.droop * (REST_FRAMES - 1));

    if (this.timer > 0) return;
    if (Math.random() < STAY_CHANCE) {
      this.planTurn(scene);
      this.next(scene);
    } else {
      this.leave(scene, DART_SPEED);
    }
  }

  private beat(): void {
    this.frame = Math.floor(this.time * BEAT_FRAMES_PER_SEC) % BEAT_FRAMES;
  }

  private lean(pitch: number, dt: number): void {
    this.pitch += (pitch - this.pitch) * (1 - Math.exp(-dt * 12));
  }
}
