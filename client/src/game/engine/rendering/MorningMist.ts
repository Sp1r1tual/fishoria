import { Container, Texture, TilingSprite } from 'pixi.js';

import type { WeatherType } from '@/common/types';

const TEXTURE_WIDTH = 512;
const TEXTURE_HEIGHT = 128;

/** Hours of the game: the mist rises before dawn and melts in the sun. */
const MIST_HOURS = { rises: 4, thick: 5.5, thins: 7.5, gone: 10 };
const WEATHER_MIST: Record<WeatherType, number> = {
  clear: 1,
  cloudy: 1.2,
  rain: 0.45,
};
/** Share of the way to a new thickness covered in a second. */
const CHANGE_PER_SEC = 0.3;

/** Bluish before the sun is up, warm after. */
const COLD_COLOR = [0x9a, 0xa8, 0xc4];
const WARM_COLOR = [0xff, 0xf6, 0xea];
const SUNRISE = { from: 4.5, to: 5.5 };

interface ILayer {
  /** Top and height, in shares of the screen, counted from the far shore. */
  top: number;
  height: number;
  alpha: number;
  /** Width of the drawn piece of mist, in heights of the screen. */
  stretch: number;
  /** Drift in heights of the screen per second. */
  drift: number;
}

/** Far mist hides the foot of the shore, near wisps are hardly there. */
const LAYERS: readonly ILayer[] = [
  { top: -0.1, height: 0.17, alpha: 0.55, stretch: 1.9, drift: 0.006 },
  { top: -0.045, height: 0.2, alpha: 0.4, stretch: 2.7, drift: -0.009 },
  { top: 0.08, height: 0.26, alpha: 0.2, stretch: 3.6, drift: 0.015 },
];

const smoothstep = (from: number, to: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** 0–1 (a little more under clouds): how thick the mist is at this hour. */
export const getMistStrength = (hour: number, weather: WeatherType): number =>
  smoothstep(MIST_HOURS.rises, MIST_HOURS.thick, hour) *
  (1 - smoothstep(MIST_HOURS.thins, MIST_HOURS.gone, hour)) *
  WEATHER_MIST[weather];

const getMistColor = (hour: number): number => {
  const warmth = smoothstep(SUNRISE.from, SUNRISE.to, hour);
  return COLD_COLOR.reduce(
    (color, cold, i) =>
      (color << 8) | Math.round(cold + (WARM_COLOR[i] - cold) * warmth),
    0,
  );
};

/** Soft noise whose left and right edges meet. */
const createNoise = (cellsX: number, cellsY: number) => {
  const grid = Array.from({ length: cellsX * (cellsY + 1) }, Math.random);
  const at = (x: number, y: number) => grid[y * cellsX + (x % cellsX)];

  return (u: number, v: number): number => {
    const x = u * cellsX;
    const y = Math.min(v * cellsY, cellsY - 1e-6);
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = smoothstep(0, 1, x - x0);
    const fy = smoothstep(0, 1, y - y0);
    const top = at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx;
    const bottom = at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx;
    return top * (1 - fy) + bottom * fy;
  };
};

function createMistTexture(): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = TEXTURE_WIDTH;
  canvas.height = TEXTURE_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not get 2d context');
  const image = ctx.createImageData(TEXTURE_WIDTH, TEXTURE_HEIGHT);

  const octaves = [
    { noise: createNoise(4, 1), weight: 0.45 },
    { noise: createNoise(9, 3), weight: 0.3 },
    { noise: createNoise(21, 6), weight: 0.17 },
    { noise: createNoise(47, 12), weight: 0.08 },
  ];

  for (let y = 0; y < TEXTURE_HEIGHT; y++) {
    const v = (y + 0.5) / TEXTURE_HEIGHT;
    // Thickest low over the water, fading to nothing at both edges.
    const body = smoothstep(0, 0.6, v) * (1 - smoothstep(0.62, 1, v));
    for (let x = 0; x < TEXTURE_WIDTH; x++) {
      const u = x / TEXTURE_WIDTH;
      const noise = octaves.reduce(
        (sum, octave) => sum + octave.noise(u, v) * octave.weight,
        0,
      );
      const alpha = body * smoothstep(0.22, 0.78, noise);
      image.data.set([255, 255, 255, alpha * 255], (y * TEXTURE_WIDTH + x) * 4);
    }
  }
  ctx.putImageData(image, 0, 0);

  return Texture.from(canvas);
}

/** A light mist over the water at dawn, drifting along the far shore. */
export class MorningMist {
  private readonly container = new Container();
  private readonly texture = createMistTexture();
  private readonly sprites: TilingSprite[];
  private strength: number | null = null;
  private screenHeight = 1;

  constructor(parent: Container) {
    this.sprites = LAYERS.map(({ alpha }, i) => {
      const sprite = new TilingSprite({ texture: this.texture, alpha });
      sprite.tilePosition.x = i * 230;
      return sprite;
    });
    this.container.addChild(...this.sprites);
    this.container.visible = false;
    parent.addChild(this.container);
  }

  /** `shoreY`: where the water meets the far shore, px. */
  resize(width: number, height: number, shoreY: number): void {
    this.screenHeight = height;
    LAYERS.forEach((layer, i) => {
      const sprite = this.sprites[i];
      const bandHeight = layer.height * height;
      sprite.position.set(0, shoreY + layer.top * height);
      sprite.setSize(width, bandHeight);
      sprite.tileScale.set(
        (layer.stretch * height) / TEXTURE_WIDTH,
        bandHeight / TEXTURE_HEIGHT,
      );
    });
  }

  /** `hour`: of the game, with its fraction. */
  update(dt: number, hour: number, weather: WeatherType): void {
    const target = getMistStrength(hour, weather);
    this.strength ??= target;
    this.strength +=
      (target - this.strength) * (1 - Math.pow(1 - CHANGE_PER_SEC, dt));

    this.container.visible = this.strength > 0.005;
    if (!this.container.visible) return;

    this.container.alpha = Math.min(1, this.strength);
    this.container.tint = getMistColor(hour);
    LAYERS.forEach(({ drift, stretch }, i) => {
      const { tilePosition } = this.sprites[i];
      const loop = stretch * this.screenHeight;
      tilePosition.x = (tilePosition.x + drift * this.screenHeight * dt) % loop;
    });
  }

  destroy(): void {
    this.container.destroy({ children: true });
    this.texture.destroy(true);
  }
}
