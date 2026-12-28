import type { Geometry } from 'pixi.js';
import { describe, expect, it } from 'vitest';

import { LAKES } from '@/common/configs/game';
import { DensityKeeper } from '@/game/engine/DensityKeeper';
import { getFireflyShare } from '@/game/engine/effects/FirefliesEffect';
import { getMidgeShare } from '@/game/engine/effects/MidgesEffect';
import { getStriderShare } from '@/game/engine/effects/StridersEffect';
import {
  createLakeGeometry,
  getNearBank,
} from '@/game/engine/rendering/lake-geometry';
import { createRippleTexture } from '@/game/engine/rendering/ripple-texture';
import { getWaterArea } from '@/game/utils/water-area';

const getArea = (geometry: Geometry): number => {
  const { data } = geometry.getBuffer('aPosition');
  const indices = geometry.getIndex().data;
  let area = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => {
      const at = indices[i + k] * 2;
      return { x: data[at], y: data[at + 1] };
    });
    area += Math.abs((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)) / 2;
  }
  return area;
};

describe.each(LAKES)('the picture of $id', (lake) => {
  const { skyline, stars, sunX } = lake.environment.sky;
  const getSkyline = (x: number) => {
    const place = x * (skyline.length - 1);
    const left = Math.min(skyline.length - 2, Math.floor(place));
    return skyline[left] + (skyline[left + 1] - skyline[left]) * (place - left);
  };

  it('is covered by the water and the shore, each place once', () => {
    const { water, shore } = createLakeGeometry(lake);
    expect(getArea(water) + getArea(shore)).toBeCloseTo(1, 1);
    expect(getArea(water)).toBeGreaterThan(0.35);
    const { data } = water.getBuffer('aPosition');
    const ys = Array.from(data).filter((_, i) => i % 2);
    expect(Math.min(...ys)).toBeCloseTo(getWaterArea(lake).minY);
    expect(Math.max(...ys)).toBe(1);
  });

  it('has still water along the shore, and waves that run', () => {
    const { water } = createLakeGeometry(lake);
    const places = water.getBuffer('aPosition').data;
    const deep = Array.from(water.getBuffer('aDeep').data);
    const free = deep.map((_, i) => places[i * 2 + 1]);
    expect(Math.min(...free.filter((_, i) => deep[i] === 0))).toBe(
      Math.min(...free),
    );
    // The edge of the screen is not a shore.
    free.forEach((y, i) => {
      if (y === 1) expect(deep[i]).toBe(1);
    });
    expect(lake.environment.waveSpeed).toBeGreaterThan(0);
  });

  it('has the sky over the shore, and the shore over the water', () => {
    const { minY, maxY } = getWaterArea(lake);
    expect(Math.min(...skyline)).toBeGreaterThan(0.1);
    expect(Math.max(...skyline)).toBeLessThanOrEqual(minY);
    expect(maxY).toBe(1);
    expect(sunX).toBeGreaterThan(0);
    expect(sunX).toBeLessThan(1);
  });

  it('has its stars in the sky', () => {
    expect(stars.length % 3).toBe(0);
    for (let i = 0; i < stars.length; i += 3) {
      const [x, y, brightness] = stars.slice(i, i + 3);
      expect(y).toBeLessThan(getSkyline(x));
      expect(brightness).toBeGreaterThan(0);
      expect(brightness).toBeLessThanOrEqual(1);
    }
  });
});

it('knows where a bank lies before the player', () => {
  const getBank = (id: string) =>
    LAKES.filter((lake) => lake.id === id).flatMap(getNearBank);
  expect(getBank('mountain_river')).toHaveLength(17);
  expect(Math.min(...getBank('mountain_river'))).toBeLessThan(1);
  expect(Math.min(...getBank('forest_lake'))).toBe(1);
});

describe('the ripples', () => {
  const { pixelWidth: size, resource } = createRippleTexture().source;
  const pixels = resource as Uint8ClampedArray;
  const at = (x: number, y: number, channel: number) =>
    pixels[((y % size) * size + (x % size)) * 4 + channel];
  const getStep = (x: number, channel: number) => {
    let sum = 0;
    for (let y = 0; y < size; y++) {
      sum += Math.abs(at(x + 1, y, channel) - at(x, y, channel));
    }
    return sum / size;
  };

  it('go on past the edge of their picture without a seam', () => {
    for (const channel of [0, 1, 2, 3]) {
      const steps = [40, 90, 150, 200].map((x) => getStep(x, channel));
      expect(getStep(size - 1, channel)).toBeLessThan(Math.max(...steps) * 1.5);
    }
  });

  it('lean to all sides alike', () => {
    for (const channel of [0, 1, 2, 3]) {
      let sum = 0;
      for (let i = channel; i < pixels.length; i += 4) sum += pixels[i];
      expect(Math.abs(sum / (size * size) - 127.5)).toBeLessThan(1.5);
    }
  });
});

describe('the insects', () => {
  it('fireflies shine at night, but not in the rain', () => {
    for (const hour of [23, 1, 3]) {
      expect(getFireflyShare(hour, 'clear')).toBe(1);
      expect(getFireflyShare(hour, 'cloudy')).toBeGreaterThan(0.5);
      expect(getFireflyShare(hour, 'rain')).toBe(0);
    }
    for (const hour of [6, 13, 20]) {
      expect(getFireflyShare(hour, 'clear')).toBe(0);
    }
  });

  it('midges dance before the sunset', () => {
    expect(getMidgeShare(20, 'clear')).toBe(1);
    expect(getMidgeShare(20, 'rain')).toBe(0);
    for (const hour of [1, 8, 13, 22]) {
      expect(getMidgeShare(hour, 'clear')).toBe(0);
    }
  });

  it('water striders run by day', () => {
    expect(getStriderShare(13, 'clear')).toBe(1);
    expect(getStriderShare(13, 'rain')).toBe(0);
    for (const hour of [2, 6, 21]) {
      expect(getStriderShare(hour, 'clear')).toBe(0);
    }
  });
});

describe('DensityKeeper', () => {
  /** `getFrameMs` tells how long a frame takes at a share of the density. */
  const play = (getFrameMs: (share: number) => number, frames = 3000) => {
    const keeper = new DensityKeeper();
    const shares = [1];
    for (let i = 0; i < frames; i++) {
      const share = keeper.measure(getFrameMs(shares[shares.length - 1]));
      if (share !== null) shares.push(share);
    }
    return shares;
  };

  it('touches nothing while the device keeps up', () => {
    expect(play(() => 16.7)).toEqual([1]);
    expect(play(() => 8.3)).toEqual([1]);
  });

  it('gives up pixels when there are too many of them, and stops in time', () => {
    const shares = play((share) => 6 + 24 * share * share);
    expect(shares.length).toBeGreaterThan(1);
    expect(shares).toEqual([...shares].sort((a, b) => b - a));
    const last = shares[shares.length - 1];
    expect(last).toBeGreaterThanOrEqual(0.5);
    expect(6 + 24 * last * last).toBeLessThanOrEqual(21);
  });

  it('is sharp again when the pixels are not to blame', () => {
    const shares = play(() => 33.3);
    expect(shares).toHaveLength(3);
    expect(shares[1]).toBeLessThan(1);
    expect(shares[2]).toBeCloseTo(1);
  });

  it('takes a pause for a pause', () => {
    const keeper = new DensityKeeper();
    for (let i = 0; i < 1000; i++) {
      expect(keeper.measure(i % 10 ? 16.7 : 3000)).toBeNull();
    }
  });
});
