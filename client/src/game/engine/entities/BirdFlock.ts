import type { BirdType } from '@/common/types';

import { randomIn, type RangeType } from '@/game/utils/random';

import {
  BIRD_LENGTH,
  FLAP_FRAMES,
  GLIDE_FRAMES,
} from '../rendering/bird-textures';

interface IBirdHabits {
  size: number;
  speed: number;
  flapsPerSec: number;
  flapSec: RangeType;
  glideSec: RangeType;
  count: RangeType;
  formation: 'loose' | 'wedge';
  spread: number;
  wander: number;
  lowChance: number;
  skimChance: number;
}

const HABITS: Record<BirdType, IBirdHabits> = {
  gull: {
    size: 34,
    speed: 88,
    flapsPerSec: 2.3,
    flapSec: [0.9, 2.2],
    glideSec: [1.6, 4.2],
    count: [1, 3],
    formation: 'loose',
    spread: 2.6,
    wander: 0.7,
    lowChance: 0.4,
    skimChance: 0.6,
  },
  duck: {
    size: 32,
    speed: 142,
    flapsPerSec: 5,
    flapSec: [6, 12],
    glideSec: [0.3, 0.7],
    count: [2, 7],
    formation: 'wedge',
    spread: 1.5,
    wander: 0.1,
    lowChance: 0.35,
    skimChance: 0,
  },
  pigeon: {
    size: 24,
    speed: 126,
    flapsPerSec: 4.6,
    flapSec: [1.6, 4],
    glideSec: [0.4, 1.1],
    count: [4, 9],
    formation: 'loose',
    spread: 1.5,
    wander: 0.4,
    lowChance: 0.15,
    skimChance: 0,
  },
  swallow: {
    size: 24,
    speed: 178,
    flapsPerSec: 6.5,
    flapSec: [0.35, 0.9],
    glideSec: [0.4, 1],
    count: [2, 5],
    formation: 'loose',
    spread: 3.4,
    wander: 1.7,
    lowChance: 0.65,
    skimChance: 0.7,
  },
};

export const MAX_BIRDS = Math.max(
  ...Object.values(HABITS).map((h) => h.count[1]),
);

const SKY_TOP = 0.19;
const SKY_BOTTOM = 0.66;
const FAR_SCALE = 0.45;
const REFERENCE_HEIGHT = 560;
const CLIMB_SLOPE = 0.14;
const OPENING_PHASE = { from: 0.2, to: 0.32 };
const OPENING_SEC = 0.09;
/** A stroke of the wings lifts the body, in its lengths. */
const BOB = 0.06;
const LIFT_PER_SEC = 30;

export interface IBirdScene {
  width: number;
  height: number;
  shoreY: number;
}

export interface IBird {
  x: number;
  y: number;
  groundY: number;
  pitch: number;
  frame: number;
}

interface IFlockBird extends IBird {
  behind: number;
  above: number;
  /** Its way without the lift of every stroke. */
  pathY: number;
  lift: number;
  seed: number;
  /** No two birds beat their wings at the same pace. */
  pace: number;
  dipX: number;
  skims: boolean;
  hasSkimmed: boolean;
  phase: number;
  isGliding: boolean;
  time: number;
  timeLeft: number;
}

export class BirdFlock {
  readonly birds: readonly IBird[];
  readonly type: BirdType;
  readonly direction: 1 | -1;
  readonly scale: number;
  readonly nearness: number;

  private readonly flock: IFlockBird[];
  private readonly habits: IBirdHabits;
  private readonly scene: IBirdScene;
  private readonly length: number;
  private readonly isLow: boolean;
  private readonly flightHeight: number;
  private readonly dipHeight: number;
  private readonly climb: number;
  private leaderX: number;
  private time = 0;

  constructor(type: BirdType, scene: IBirdScene) {
    const habits = HABITS[type];
    const { width, height, shoreY } = scene;

    this.type = type;
    this.habits = habits;
    this.scene = scene;
    this.direction = Math.random() < 0.5 ? 1 : -1;
    this.isLow = Math.random() < habits.lowChance;
    this.nearness = this.isLow ? randomIn([0.55, 1]) : Math.random();

    const screenScale = Math.max(0.6, Math.min(1.6, height / REFERENCE_HEIGHT));
    this.length =
      habits.size * screenScale * (FAR_SCALE + (1 - FAR_SCALE) * this.nearness);
    this.scale = this.length / BIRD_LENGTH;

    let groundY = shoreY;
    if (this.isLow) {
      groundY += (height - shoreY) * (0.1 + 0.36 * (this.nearness - 0.5));
      this.flightHeight = height * randomIn([0.09, 0.17]);
    } else {
      const top = height * SKY_TOP;
      const bottom = Math.max(top, shoreY * SKY_BOTTOM);
      this.flightHeight =
        shoreY - (bottom + (top - bottom) * this.nearness * randomIn([0.7, 1]));
    }
    this.dipHeight = this.length * 0.75;
    this.climb = (Math.random() - 0.5) * 0.16;
    this.leaderX = this.direction > 0 ? -this.length : width + this.length;

    const count = Math.round(randomIn(habits.count));
    const dipX = width * randomIn([0.3, 0.7]);
    this.flock = Array.from({ length: count }, (_, i) => ({
      x: 0,
      y: 0,
      groundY,
      pitch: 0,
      frame: 0,
      ...this.getPlace(i),
      pathY: 0,
      lift: 0,
      seed: Math.random() * 100,
      pace: randomIn([0.9, 1.12]),
      dipX: dipX + (Math.random() - 0.5) * width * 0.16,
      skims: this.isLow && Math.random() < habits.skimChance,
      hasSkimmed: false,
      phase: Math.random(),
      isGliding: false,
      time: 0,
      timeLeft: randomIn(habits.flapSec) * Math.random(),
    }));
    this.birds = this.flock;
    for (const bird of this.flock) {
      Object.assign(bird, this.getPosition(bird));
      bird.pathY = bird.y;
    }
  }

  private getPlace(index: number): { behind: number; above: number } {
    const { formation, spread } = this.habits;
    if (formation === 'wedge') {
      const row = Math.ceil(index / 2);
      const side = index % 2 ? 1 : -1;
      return {
        behind: row * spread + Math.random() * 0.3,
        above: row * side * 0.55 + (Math.random() - 0.5) * 0.2,
      };
    }
    return {
      behind: index * spread * (0.45 + Math.random() * 0.55),
      above: (Math.random() - 0.5) * spread * 0.9,
    };
  }

  private getPosition(bird: IFlockBird): { x: number; y: number } {
    const { width, height } = this.scene;
    const { wander } = this.habits;
    const { length, time, direction } = this;
    const stray = (speed: number) =>
      (Math.sin(time * speed + bird.seed) +
        0.5 * Math.sin(time * speed * 1.7 + bird.seed * 2.3)) *
      wander *
      length;

    const x =
      this.leaderX - direction * bird.behind * length + stray(0.8) * 0.6;
    const progress = direction > 0 ? x / width : 1 - x / width;
    const own = bird.above * length + stray(1.15);

    let over = this.flightHeight * (1 + this.climb * (progress * 2 - 1)) + own;
    if (this.isLow) {
      const away = (x - bird.dipX) / (width * 0.17);
      const dip = Math.exp(-away * away);
      const low = bird.skims
        ? length * 0.12
        : this.dipHeight + Math.max(0, own);
      over = Math.max(low, over) * (1 - dip) + low * dip;
    }
    return { x, y: Math.max(height * SKY_TOP, bird.groundY - over) };
  }

  update(dt: number, onSkim: (x: number, y: number) => void): void {
    if (dt <= 0) return;
    this.time += dt;
    const nearSpeed = this.habits.speed / this.habits.size;
    this.leaderX += this.direction * nearSpeed * this.length * dt;

    for (const bird of this.flock) {
      const { x, y } = this.getPosition(bird);
      const slope = (y - bird.pathY) / Math.max(0.01, Math.abs(x - bird.x));
      const nose = Math.atan(slope) * 0.75;
      bird.pitch += (nose - bird.pitch) * (1 - Math.exp(-dt * 7));

      const hasPassedDip = (bird.x - bird.dipX) * (x - bird.dipX) <= 0;
      if (bird.skims && !bird.hasSkimmed && hasPassedDip) {
        bird.hasSkimmed = true;
        onSkim(x, bird.groundY);
      }
      bird.x = x;
      bird.pathY = y;
      this.flap(bird, dt, slope);
      const lift = bird.isGliding
        ? 0
        : Math.sin(bird.phase * Math.PI * 2 - 0.6) * BOB * this.length;
      bird.lift += (lift - bird.lift) * (1 - Math.exp(-dt * LIFT_PER_SEC));
      bird.y = y + bird.lift;
    }
  }

  private flap(bird: IFlockBird, dt: number, slope: number): void {
    const { flapsPerSec, flapSec, glideSec } = this.habits;
    bird.time += dt;
    bird.timeLeft -= dt;
    const isClimbing = slope < -CLIMB_SLOPE;

    if (bird.isGliding) {
      if (bird.timeLeft <= 0 || isClimbing) {
        bird.isGliding = false;
        bird.time = 0;
        bird.timeLeft = randomIn(flapSec);
      }
    } else {
      bird.phase =
        (bird.phase + flapsPerSec * bird.pace * (isClimbing ? 1.2 : 1) * dt) %
        1;
      const canOpen =
        bird.phase > OPENING_PHASE.from && bird.phase < OPENING_PHASE.to;
      if (bird.timeLeft <= 0 && canOpen && !isClimbing) {
        bird.isGliding = true;
        bird.time = 0;
        bird.timeLeft = randomIn(glideSec);
      }
    }

    bird.frame = bird.isGliding
      ? GLIDE_FRAMES[bird.time < OPENING_SEC ? 0 : 1]
      : Math.floor(bird.phase * FLAP_FRAMES);
  }

  get isGone(): boolean {
    const { width } = this.scene;
    const margin = this.length * 2;
    return this.flock.every(({ x }) =>
      this.direction > 0 ? x > width + margin : x < -margin,
    );
  }
}
