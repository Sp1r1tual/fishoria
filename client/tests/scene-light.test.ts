import { describe, expect, it } from 'vitest';

import type { WeatherType } from '@/common/types';

import {
  getSceneLight,
  getSceneLook,
  SceneLight,
} from '@/game/engine/rendering/SceneLight';

const channels = (tint: number) => [
  (tint >> 16) & 0xff,
  (tint >> 8) & 0xff,
  tint & 0xff,
];
const warmth = (tint: number) => channels(tint)[0] - channels(tint)[2];

const isNight = (hour: number) => hour < 5 || hour >= 22;
const lightAt = (hour: number, weather: WeatherType) => {
  const light = new SceneLight();
  light.changePicture();
  light.update(0, hour, weather, isNight(hour));
  return light;
};
const tintAt = (hour: number, weather: WeatherType) =>
  lightAt(hour, weather).getSceneTint();

describe('SceneLight', () => {
  it('leaves the pictures as they are on a clear day and at night', () => {
    expect(tintAt(13, 'clear')).toBe(0xffffff);
    expect(tintAt(1, 'clear')).toBe(0xffffff);
  });

  it('is warm in the evening, less so in the morning', () => {
    const evening = warmth(tintAt(19.5, 'clear'));
    const morning = warmth(tintAt(7.5, 'clear'));
    expect(evening).toBeGreaterThan(morning);
    expect(morning).toBeGreaterThan(0);
  });

  it('is darker and less warm under clouds and in the rain', () => {
    const clear = tintAt(19.5, 'clear');
    const cloudy = tintAt(19.5, 'cloudy');
    const rain = tintAt(19.5, 'rain');
    expect(channels(cloudy)[0]).toBeLessThan(channels(clear)[0]);
    expect(channels(rain)[0]).toBeLessThan(channels(cloudy)[0]);
    expect(warmth(cloudy)).toBeLessThan(warmth(clear));
    expect(warmth(rain)).toBeLessThan(warmth(cloudy));
  });

  it('darkens the rod at night', () => {
    const [r, g, b] = channels(lightAt(1, 'clear').rodTint);
    expect(Math.max(r, g, b)).toBeLessThan(200);
    expect(b).toBeGreaterThan(r);
  });

  it('goes through the day without a jump, dark at both ends of it', () => {
    let before = getSceneLook(5, 'clear');
    for (let hour = 5.1; hour < 22; hour += 0.1) {
      const look = getSceneLook(hour, 'clear');
      for (const part of ['land', 'zenith', 'horizon', 'glow'] as const) {
        look[part].forEach((channel, i) =>
          expect(Math.abs(channel - before[part][i])).toBeLessThan(0.07),
        );
      }
      before = look;
    }
    for (const hour of [5, 21.99]) {
      const [r, , b] = getSceneLook(hour, 'clear').land;
      expect(b).toBeLessThan(0.7);
      expect(b).toBeGreaterThan(r);
    }
  });

  it('changes smoothly, at the same speed at any frame rate', () => {
    const at60 = lightAt(13, 'clear');
    const at20 = lightAt(13, 'clear');
    for (let i = 0; i < 60; i++) at60.update(1 / 60, 19.5, 'clear', false);
    for (let i = 0; i < 20; i++) at20.update(1 / 20, 19.5, 'clear', false);
    expect(warmth(at60.getSceneTint())).toBeGreaterThan(10);
    expect(warmth(at60.getSceneTint())).toBeLessThan(
      warmth(tintAt(19.5, 'clear')),
    );
    expect(
      Math.abs(warmth(at60.getSceneTint()) - warmth(at20.getSceneTint())),
    ).toBeLessThanOrEqual(1);

    for (let i = 0; i < 900; i++) at60.update(1 / 60, 19.5, 'clear', false);
    expect(at60.getSceneTint()).toBe(tintAt(19.5, 'clear'));
  });

  it('keeps the dusk on the old picture while the night one comes', () => {
    const light = lightAt(21.99, 'clear');
    const dusk = light.getSceneTint();
    light.changePicture();
    light.update(1 / 60, 22, 'clear', true);
    expect(light.getSceneTint(1)).toBe(dusk);
    expect(light.getSceneTint(0)).toBe(0xffffff);
  });

  it('does not light up a day picture when the night one is late', () => {
    const light = lightAt(21.99, 'clear');
    for (let i = 0; i < 300; i++) light.update(1 / 60, 23, 'clear', false);
    expect(channels(light.getSceneTint())[0]).toBeLessThan(90);
  });

  it('gives one colour for a whole picture as well', () => {
    expect(getSceneLight('day', 'clear')).toEqual([255, 255, 255]);
    const [r, , b] = getSceneLight('evening', 'clear');
    expect(r - b).toBeGreaterThan(40);
  });
});
