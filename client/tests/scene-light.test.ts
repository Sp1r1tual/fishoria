import { describe, expect, it } from 'vitest';

import { SceneLight } from '@/game/engine/rendering/SceneLight';

const channels = (tint: number) => [
  (tint >> 16) & 0xff,
  (tint >> 8) & 0xff,
  tint & 0xff,
];
/** How much warmer than grey: red over blue. */
const warmth = (tint: number) => channels(tint)[0] - channels(tint)[2];

const lightAt = (...args: Parameters<SceneLight['set']>) => {
  const light = new SceneLight();
  light.set(...args);
  return light;
};

describe('SceneLight', () => {
  it('leaves the pictures as they are on a clear day and at night', () => {
    expect(lightAt('day', 'clear').sceneTint).toBe(0xffffff);
    expect(lightAt('night', 'clear').sceneTint).toBe(0xffffff);
  });

  it('is warm in the evening, less so in the morning', () => {
    const evening = warmth(lightAt('evening', 'clear').sceneTint);
    const morning = warmth(lightAt('morning', 'clear').sceneTint);
    expect(evening).toBeGreaterThan(morning);
    expect(morning).toBeGreaterThan(0);
  });

  it('is darker and less warm under clouds and in the rain', () => {
    const clear = lightAt('evening', 'clear').sceneTint;
    const cloudy = lightAt('evening', 'cloudy').sceneTint;
    const rain = lightAt('evening', 'rain').sceneTint;
    expect(channels(cloudy)[0]).toBeLessThan(channels(clear)[0]);
    expect(channels(rain)[0]).toBeLessThan(channels(cloudy)[0]);
    expect(warmth(cloudy)).toBeLessThan(warmth(clear));
    expect(warmth(rain)).toBeLessThan(warmth(cloudy));
  });

  it('darkens the rod at night', () => {
    const [r, g, b] = channels(lightAt('night', 'clear').rodTint);
    expect(Math.max(r, g, b)).toBeLessThan(200);
    expect(b).toBeGreaterThan(r);
  });

  it('changes smoothly, at the same speed at any frame rate', () => {
    const at60 = lightAt('day', 'clear');
    const at20 = lightAt('day', 'clear');
    at60.set('evening', 'clear');
    at20.set('evening', 'clear');
    expect(at60.sceneTint).toBe(0xffffff);

    for (let i = 0; i < 60; i++) at60.update(1 / 60);
    for (let i = 0; i < 20; i++) at20.update(1 / 20);
    expect(warmth(at60.sceneTint)).toBeGreaterThan(10);
    expect(
      Math.abs(warmth(at60.sceneTint) - warmth(at20.sceneTint)),
    ).toBeLessThanOrEqual(1);

    for (let i = 0; i < 600; i++) at60.update(1 / 60);
    expect(at60.sceneTint).toBe(lightAt('evening', 'clear').sceneTint);
  });
});
