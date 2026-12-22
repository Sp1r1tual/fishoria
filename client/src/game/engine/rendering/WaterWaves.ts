/** Rings on the water that the shader draws at the same time. */
export const MAX_WAVES = 8;

/** A strong wave is seen this long, a weak one less. */
const LIFE_SEC = { base: 1.4, perStrength: 3.2 };
/** A wave this close to a fresh one joins it (a thrashing fish, px and sec). */
const JOIN_DISTANCE = 14;
const JOIN_SEC = 0.35;

interface IWave {
  x: number;
  y: number;
  age: number;
  /** 0–1: from a nibble to a heavy splash. */
  strength: number;
}

const getLife = ({ strength }: IWave) =>
  LIFE_SEC.base + LIFE_SEC.perStrength * strength;

/** What is left of the wave, 0–1. */
const getPower = (wave: IWave) =>
  wave.strength * Math.max(0, 1 - wave.age / getLife(wave));

/** The rings that are on the water now. */
export class WaterWaves {
  private waves: IWave[] = [];
  /** x, y, age, power of every wave: goes to the shader as it is. */
  readonly data = new Float32Array(MAX_WAVES * 4);

  add(x: number, y: number, strength: number): void {
    const wave = { x, y, age: 0, strength: Math.max(0, Math.min(1, strength)) };

    const joined = this.waves.find(
      (w) => w.age < JOIN_SEC && Math.hypot(w.x - x, w.y - y) < JOIN_DISTANCE,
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
    this.waves.forEach((wave, i) =>
      this.data.set([wave.x, wave.y, wave.age, getPower(wave)], i * 4),
    );
  }
}
