/** Splashes on the water that the shader draws at the same time. */
export const MAX_WAVES = 12;

/** A strong wave is seen this long, a weak one less. */
const LIFE_SEC = { base: 1.2, perStrength: 4.6 };
/** A weak touch makes small waves: their size against those of a big splash. */
const SIZE = { base: 0.8, perStrength: 1 };
/** A wave this close to a fresh one joins it (a thrashing fish, px and sec). */
const JOIN_DISTANCE = 14;
const JOIN_SEC = 0.35;

interface IWave {
  x: number;
  y: number;
  /** Seconds; below zero – until it starts. */
  age: number;
  /** 0–1: from a nibble to a heavy splash. */
  strength: number;
  /** Radians: no two splashes are uneven in the same way. */
  turn: number;
}

const getLife = ({ strength }: IWave) =>
  LIFE_SEC.base + LIFE_SEC.perStrength * strength;

/** What is left of the wave, 0–1. */
const getPower = (wave: IWave) =>
  wave.strength *
  Math.pow(Math.max(0, 1 - Math.max(0, wave.age) / getLife(wave)), 1.5);

/** The rings that are on the water now. */
export class WaterWaves {
  private waves: IWave[] = [];
  /** x, y, age, power of every wave: goes to the shader as it is. */
  readonly data = new Float32Array(MAX_WAVES * 4);
  /** Size and turn of every wave, then two empty places. */
  readonly kinds = new Float32Array(MAX_WAVES * 4);

  /** `delay`: seconds until the wave starts. */
  add(x: number, y: number, strength: number, delay = 0): void {
    const wave = {
      x,
      y,
      age: -delay,
      strength: Math.max(0, Math.min(1, strength)),
      turn: Math.random() * Math.PI * 2,
    };

    const joined = this.waves.find(
      (w) =>
        Math.abs(w.age - wave.age) < JOIN_SEC &&
        Math.hypot(w.x - x, w.y - y) < JOIN_DISTANCE,
    );
    if (joined) {
      joined.strength = Math.max(joined.strength, wave.strength);
      return;
    }

    if (this.waves.length === MAX_WAVES) {
      const weakest = this.waves.reduce((a, b) =>
        getPower(b) < getPower(a) ? b : a,
      );
      if (getPower(weakest) > wave.strength) return;
      this.waves.splice(this.waves.indexOf(weakest), 1);
    }
    this.waves.push(wave);
  }

  update(dt: number): void {
    for (const wave of this.waves) wave.age += dt;
    this.waves = this.waves.filter((wave) => getPower(wave) > 0);

    this.data.fill(0);
    this.waves
      .filter(({ age }) => age > 0)
      .forEach((wave, i) => {
        const { x, y, age, strength, turn } = wave;
        const size = SIZE.base + SIZE.perStrength * strength;
        this.data.set([x, y, age, getPower(wave)], i * 4);
        this.kinds.set([size, turn], i * 4);
      });
  }
}
