import { describe, expect, it } from 'vitest';

import { getMistStrength } from '@/game/engine/rendering/MorningMist';
import { MAX_WAVES, WaterWaves } from '@/game/engine/rendering/WaterWaves';

/** Rings that are drawn now: x, y, age and power of each. */
const drawn = ({ data }: WaterWaves) =>
  Array.from({ length: MAX_WAVES }, (_, i) => {
    const [x, y, age, power] = data.slice(i * 4, i * 4 + 4);
    return { x, y, age, power };
  }).filter(({ power }) => power > 0);

describe('WaterWaves', () => {
  it('a ring runs from its place, weakens and is gone', () => {
    const waves = new WaterWaves();
    waves.add(300, 400, 1);
    waves.update(0.5);
    const [young] = drawn(waves);
    expect(young).toMatchObject({ x: 300, y: 400, age: 0.5 });

    waves.update(1);
    const [old] = drawn(waves);
    expect(old.age).toBe(1.5);
    expect(old.power).toBeLessThan(young.power);

    waves.update(10);
    expect(drawn(waves)).toEqual([]);
  });

  it('a splash is seen longer than a touch', () => {
    const waves = new WaterWaves();
    waves.add(100, 400, 0.1);
    waves.add(500, 400, 1);
    waves.update(2);
    expect(drawn(waves).map(({ x }) => x)).toEqual([500]);
  });

  it('touches at one place and moment make one ring, the strongest', () => {
    const waves = new WaterWaves();
    waves.add(300, 400, 0.3);
    waves.add(305, 402, 0.8);
    waves.add(302, 401, 0.2);
    waves.update(0.01);
    expect(drawn(waves)).toHaveLength(1);
    expect(drawn(waves)[0].power).toBeCloseTo(0.8, 1);

    waves.update(1);
    waves.add(300, 400, 0.5);
    waves.update(0.01);
    expect(drawn(waves)).toHaveLength(2);
  });

  it('when there is no room, a new ring replaces only a weaker one', () => {
    const waves = new WaterWaves();
    waves.add(0, 400, 0.3);
    for (let i = 1; i < MAX_WAVES; i++) waves.add(i * 50, 400, 0.6);

    waves.add(900, 400, 0.1);
    waves.update(0.01);
    expect(drawn(waves).some(({ x }) => x === 900)).toBe(false);

    waves.add(950, 400, 1);
    waves.update(0.01);
    const places = drawn(waves).map(({ x }) => x);
    expect(places).toHaveLength(MAX_WAVES);
    expect(places).toContain(950);
    expect(places).not.toContain(0);
  });
});

describe('getMistStrength', () => {
  it('there is mist only at dawn', () => {
    for (const hour of [0, 4, 10, 13, 18, 23])
      expect(getMistStrength(hour, 'clear')).toBe(0);
    expect(getMistStrength(6, 'clear')).toBe(1);
  });

  it('rises before dawn and melts through the morning', () => {
    const at = (hour: number) => getMistStrength(hour, 'clear');
    expect(at(4.5)).toBeLessThan(at(5));
    expect(at(8)).toBeGreaterThan(at(9));
    expect(at(9)).toBeGreaterThan(0);
  });

  it('rain washes most of it away', () => {
    expect(getMistStrength(6, 'rain')).toBeLessThan(
      getMistStrength(6, 'clear') / 2,
    );
  });
});
