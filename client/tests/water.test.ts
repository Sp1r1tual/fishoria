import { Container } from 'pixi.js';
import { describe, expect, it, vi } from 'vitest';

import { LAKES } from '@/common/configs/game';
import { FloatEntity } from '@/game/engine/entities/FloatEntity';
import { getMistStrength } from '@/game/engine/rendering/MorningMist';
import { WaterWake } from '@/game/engine/rendering/WaterWake';
import { MAX_WAVES, WaterWaves } from '@/game/engine/rendering/WaterWaves';
import { DepthSystem } from '@/game/engine/systems/DepthSystem';
import { getDepthInArea, getWaterArea } from '@/game/utils/water-area';
import { getDepthColor, getDepthLevels } from '@/common/utils/depth-scale.util';
import { getContour } from '@/game/engine/debug/contour';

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

describe('WaterWaves after a cast', () => {
  it('a delayed wave comes in its time, not joined to the first one', () => {
    const waves = new WaterWaves();
    waves.add(300, 400, 1);
    waves.add(300, 400, 0.5, 0.4);
    waves.update(0.3);
    expect(drawn(waves)).toHaveLength(1);

    waves.update(0.2);
    expect(drawn(waves).map(({ age }) => age)).toEqual([
      expect.closeTo(0.5),
      expect.closeTo(0.1),
    ]);
  });

  it('knows how far its first ring has gone', () => {
    const waves = new WaterWaves();
    waves.add(100, 400, 1);
    waves.update(0.5);
    const young = waves.kinds[2];
    waves.update(1);
    expect(young).toBeGreaterThan(20);
    expect(waves.kinds[2]).toBeGreaterThan(young * 2);
  });

  it('a splash makes larger rings than a touch', () => {
    const waves = new WaterWaves();
    waves.add(100, 400, 0.1);
    waves.add(500, 400, 1);
    waves.update(0.1);
    const [touch, splash] = [waves.kinds[0], waves.kinds[4]];
    expect(splash).toBeGreaterThan(touch);
  });
});

describe('FloatEntity', () => {
  const STEP = 1 / 60;
  const SCALE = 0.8;
  const PLACE = { x: 300, y: 400 };
  type StateType = NonNullable<Parameters<FloatEntity['update']>[0]>;

  const play = (change: Partial<StateType>) => {
    const over = new Container();
    const water = new Container();
    const onWave = vi.fn();
    const float = new FloatEntity(over, water, onWave);
    const knots = Array.from({ length: 120 }, (_, i) => {
      const time = 10 + i * STEP;
      const calm = { isBite: false, isLoose: false, interest: 0 };
      const timeSinceCast = time;
      float.update(
        { ...PLACE, scale: SCALE, ...calm, timeSinceCast, time, ...change },
        STEP,
        0xffffff,
        0,
      );
      return { ...float.knot };
    });
    return { float, over, water, onWave, knots };
  };

  it.each<[string, Partial<StateType>]>([
    ['at rest', {}],
    ['with a fish at the bait', { interest: 0.9 }],
    ['lying on its side', { isLoose: true }],
    ['in a bite', { isBite: true }],
  ])('holds the line %s', (_, change) => {
    for (const { x, y } of play(change).knots) {
      expect(Math.hypot(x - PLACE.x, y - PLACE.y)).toBeLessThan(12);
      expect(y).toBeLessThanOrEqual(PLACE.y);
    }
  });

  it('takes the line along when it dips and when it lies down', () => {
    const [rest, bite, side] = [{}, { isBite: true }, { isLoose: true }].map(
      (change) => play(change).knots[119],
    );
    expect(bite.y).toBeGreaterThan(rest.y);
    expect(side.x).toBeLessThan(rest.x - 4);
  });

  it('rocks the water in a bite and leaves it calm at rest', () => {
    expect(play({}).onWave).not.toHaveBeenCalled();
    expect(play({ isBite: true }).onWave).toHaveBeenCalled();
  });

  it('is gone together with its reflection', () => {
    const { float, over, water } = play({});
    const isSeen = () =>
      [over, water].map(({ children }) => children[0].visible);
    expect(isSeen()).toEqual([true, true]);
    float.update(null, STEP, 0xffffff, 0);
    expect(isSeen()).toEqual([false, false]);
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

describe.each(LAKES)('the bottom of $id', (lake) => {
  const depths = new DepthSystem(lake.depthMap);
  const area = getWaterArea(lake);
  const at = (nx: number, ny: number) => getDepthInArea(depths, area, nx, ny);

  it('lies under the water, from shore to shore', () => {
    expect(area.minY).toBeGreaterThan(0);
    expect(area.maxY).toBeGreaterThan(area.minY);
    for (const nx of [0, 0.3, 1]) {
      expect(at(nx, area.minY)).toBeCloseTo(depths.getDepthAt(nx, 0));
      expect(at(nx, (area.minY + area.maxY) / 2)).toBeCloseTo(
        depths.getDepthAt(nx, 0.5),
      );
      expect(at(nx, area.maxY)).toBeCloseTo(depths.getDepthAt(nx, 1));
    }
  });

  it('goes on past its edges as it was there', () => {
    expect(at(0.5, 0)).toBe(at(0.5, area.minY));
    expect(at(-1, area.minY)).toBe(at(0, area.minY));
    expect(at(2, 2)).toBe(at(1, area.maxY));
  });
});

describe('the map of the depths', () => {
  it('draws a line where the depth is equal to the level', () => {
    const slope = [
      [0, 2, 4],
      [0, 2, 4],
    ];
    const lines = getContour(slope, 3);
    expect(lines).toHaveLength(1);
    const [[x1, y1, x2, y2]] = lines;
    expect([x1, x2]).toEqual([1.5, 1.5]);
    expect([y1, y2].sort()).toEqual([0, 1]);
    expect(getContour(slope, 5)).toEqual([]);
  });

  it('has its own colour for every level of the lake', () => {
    const colors = getDepthLevels(0.5, 2.7).map((depth) =>
      getDepthColor((depth - 0.5) / 2.2).join(),
    );
    expect(new Set(colors).size).toBe(6);
    expect(getDepthColor(-1)).toEqual(getDepthColor(0));
    expect(getDepthColor(2)).toEqual(getDepthColor(1));
  });
});

describe('WaterWake', () => {
  const WATER = { top: 300, height: 500, width: 1200 };

  const createWake = () => {
    const wake = new WaterWake();
    wake.resize(WATER);
    return wake;
  };
  const sail = (wake: WaterWake, y: number, frames = 30) =>
    Array.from({ length: frames }, (_, i) => {
      wake.lead({ x: 200 + i * 20, y });
      return [...wake.update(1 / 60)];
    }).flat();
  const wait = (wake: WaterWake, sec: number) =>
    Array.from({ length: sec * 60 }, () => [...wake.update(1 / 60)]).flat();

  it('has no holes in the way of the boat', () => {
    const steps = sail(createWake(), 700);

    expect(steps.length).toBeGreaterThan(60);
    steps.slice(1).forEach(({ from }, i) => expect(from).toEqual(steps[i].to));
  });

  it('goes a longer way on the far water than on the near one', () => {
    const measure = (y: number) =>
      sail(createWake(), y).reduce((sum, { way }) => sum + way, 0);

    expect(measure(350)).toBeGreaterThan(measure(780) * 1.2);
  });

  it('pushes nothing when the boat stands, and later rests', () => {
    const wake = createWake();
    expect(wait(wake, 1)).toEqual([]);

    sail(wake, 700);
    const steps = wait(wake, 3);
    expect(steps.length).toBeGreaterThan(0);
    expect(steps.at(-1)?.way).toBe(0);

    wait(wake, 15);
    expect(wait(wake, 1)).toEqual([]);
  });

  it('does not draw a line to where the pointer comes back', () => {
    const wake = createWake();
    sail(wake, 700);
    wake.lead(null);
    expect(wait(wake, 1).every(({ way }) => way === 0)).toBe(true);

    wake.lead({ x: 1000, y: 700 });
    expect(wait(wake, 1).every(({ way }) => way === 0)).toBe(true);
  });
});
