import { BufferImageSource, Texture } from 'pixi.js';

/** A power of two: the transform below knows no other sizes. */
const SIZE = 256;
const COUNT = SIZE * SIZE;

/** How many deviations of a value fit into a byte: more is cut off. */
const RANGE = 3.2;

/** Waves per side of the picture. */
const WAVES = { longest: 3.5, shortest: 46 };
const FINE = { longest: 26, shortest: 60 };
const CLOUDS = { longest: 1.2, shortest: 20 };

interface IRange {
  longest: number;
  shortest: number;
}

interface IComplexField {
  re: Float32Array;
  im: Float32Array;
}

const createField = (): IComplexField => ({
  re: new Float32Array(COUNT),
  im: new Float32Array(COUNT),
});

/*
 * Everything that is counted more than once is in a table: a phone would stand
 * still for half a second otherwise.
 */
const toTable = (length: number, count: (i: number) => number) =>
  Float32Array.from({ length }, (_, i) => count(i));

const COS = toTable(SIZE, (i) => Math.cos((i / SIZE) * Math.PI * 2));
const SIN = toTable(SIZE, (i) => Math.sin((i / SIZE) * Math.PI * 2));
/** The order in which the transform takes the values: bits from end to end. */
const ORDER = toTable(SIZE, (i) =>
  parseInt(
    i.toString(2).padStart(Math.log2(SIZE), '0').split('').reverse().join(''),
    2,
  ),
);

/** One line of the inverse Fourier transform, in place. */
function transformLine(
  { re, im }: IComplexField,
  start: number,
  step: number,
): void {
  for (let i = 0; i < SIZE; i++) {
    if (ORDER[i] <= i) continue;
    const a = start + i * step;
    const b = start + ORDER[i] * step;
    const x = re[a];
    const y = im[a];
    re[a] = re[b];
    im[a] = im[b];
    re[b] = x;
    im[b] = y;
  }

  for (let half = 1; half < SIZE; half *= 2) {
    const turn = SIZE / (half * 2);
    for (let k = 0; k < half; k++) {
      const cos = COS[k * turn];
      const sin = SIN[k * turn];
      for (let i = k; i < SIZE; i += half * 2) {
        const a = start + i * step;
        const b = a + half * step;
        const x = re[b] * cos - im[b] * sin;
        const y = re[b] * sin + im[b] * cos;
        re[b] = re[a] - x;
        im[b] = im[a] - y;
        re[a] += x;
        im[a] += y;
      }
    }
  }
}

/** There are no finer waves: the lines of the picture past them are empty. */
const FINEST = 84;

function transform(field: IComplexField): void {
  for (let i = -FINEST; i <= FINEST; i++) {
    transformLine(field, ((i + SIZE) % SIZE) * SIZE, 1);
  }
  for (let i = 0; i < SIZE; i++) transformLine(field, i, SIZE);
}

/** Lengths of the waves are rounded to a quarter of one. */
const FINENESS = 4;

/** Smooth ends: a sharp one would ring over the whole picture. */
const toBand = ({ longest, shortest }: IRange) =>
  toTable(SIZE * FINENESS, (i) => {
    const k = Math.max(i, 1) / FINENESS;
    return (
      Math.exp(-((longest / k) ** 2) / 2) * Math.exp(-((k / shortest) ** 4))
    );
  });

/** Every wave and its twin of the opposite sign make a real number. */
function forEachWave(
  visit: (i: number, twin: number, kx: number, ky: number) => void,
): void {
  for (let ky = 0; ky <= FINEST; ky++) {
    for (let kx = ky ? -FINEST : 1; kx <= FINEST; kx++) {
      if (kx * kx + ky * ky > FINEST * FINEST) continue;
      const i = ky * SIZE + ((kx + SIZE) % SIZE);
      const twin = ((SIZE - ky) % SIZE) * SIZE + ((SIZE - kx) % SIZE);
      visit(i, twin, kx, ky);
    }
  }
}

function writeChannel(
  values: Float32Array,
  pixels: Uint8ClampedArray,
  channel: number,
): void {
  let sum = 0;
  for (let i = 0; i < COUNT; i++) sum += values[i] * values[i];
  const scale = 127.5 / RANGE / Math.sqrt(sum / COUNT);
  for (let i = 0; i < COUNT; i++) {
    pixels[i * 4 + channel] = 127.5 + values[i] * scale;
  }
}

/**
 * The surface of water that repeats itself without a seam: a sum of thousands
 * of waves, so that no pattern is seen in it. Red and green are the slopes of
 * the waves along x and y, blue is the slope of the finest ripples along y,
 * alpha is a soft noise for clouds and breaths of wind.
 */
function paintRipples(): Uint8ClampedArray {
  const slopes = createField();
  const others = createField();
  const [waves, ripples, clouds] = [WAVES, FINE, CLOUDS].map(toBand);

  forEachWave((i, twin, kx, ky) => {
    const k = Math.sqrt(kx * kx + ky * ky);
    const length = Math.round(k * FINENESS);
    // The wind blows along y, and few waves run across it.
    const wind = 0.3 + (0.7 * ky * ky) / (k * k);
    // Every wave starts from its own place.
    let turn = Math.floor(Math.random() * SIZE);
    const wave = (waves[length] * wind) / (k * k);
    const re = COS[turn] * wave;
    const im = SIN[turn] * wave;
    // Two real pictures in one complex: the slope along x and along y.
    slopes.re[i] = -kx * im - ky * re;
    slopes.im[i] = kx * re - ky * im;
    slopes.re[twin] = -kx * im + ky * re;
    slopes.im[twin] = -kx * re - ky * im;

    turn = Math.floor(Math.random() * SIZE);
    const ripple = (ripples[length] * wind) / k;
    const rippleRe = COS[turn] * ripple;
    const rippleIm = SIN[turn] * ripple;
    turn = Math.floor(Math.random() * SIZE);
    const cloud = clouds[length] / (k * Math.sqrt(k));
    const cloudRe = COS[turn] * cloud;
    const cloudIm = SIN[turn] * cloud;
    others.re[i] = rippleRe - cloudIm;
    others.im[i] = rippleIm + cloudRe;
    others.re[twin] = rippleRe + cloudIm;
    others.im[twin] = -rippleIm + cloudRe;
  });
  transform(slopes);
  transform(others);

  const pixels = new Uint8ClampedArray(COUNT * 4);
  [slopes.re, slopes.im, others.re, others.im].forEach((values, channel) =>
    writeChannel(values, pixels, channel),
  );
  return pixels;
}

let pixels: Uint8ClampedArray | null = null;

/** The picture is counted once; every scene has its own texture of it. */
export function createRippleTexture(): Texture {
  pixels ??= paintRipples();
  return new Texture({
    source: new BufferImageSource({
      resource: pixels,
      width: SIZE,
      height: SIZE,
      format: 'rgba8unorm',
      alphaMode: 'no-premultiply-alpha',
      addressMode: 'repeat',
      autoGenerateMipmaps: true,
    }),
  });
}
