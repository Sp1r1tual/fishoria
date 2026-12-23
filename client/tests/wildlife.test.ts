import { describe, expect, it } from 'vitest';

import type { BirdType } from '@/common/types';
import { LAKES } from '@/common/configs/game';
import { BirdFlock, MAX_BIRDS } from '@/game/engine/entities/BirdFlock';
import {
  DragonflyFlight,
  type IDragonflyScene,
} from '@/game/engine/entities/DragonflyFlight';
import { PredatorHunt } from '@/game/engine/entities/PredatorHunt';

const STEP = 1 / 60;
const LAKE = { width: 1100, height: 560, shoreY: 300 };
const KINDS: BirdType[] = ['gull', 'duck', 'pigeon', 'swallow'];

describe('BirdFlock', () => {
  it.each(KINDS)('%s crosses the lake in sight and leaves', (kind) => {
    for (let attempt = 0; attempt < 40; attempt++) {
      const flock = new BirdFlock(kind, LAKE);
      const touches = new Map<number, number>();
      expect(flock.birds.length).toBeLessThanOrEqual(MAX_BIRDS);

      let time = 0;
      while (!flock.isGone && time < 90) {
        flock.update(STEP, (x) => touches.set(x, (touches.get(x) ?? 0) + 1));
        time += STEP;
        for (const { y, groundY, frame, pitch } of flock.birds) {
          // Not behind the panels at the top and not under the water.
          if (y < LAKE.height * 0.185 || y > groundY)
            throw new Error(`${kind} is at ${y}, the water is at ${groundY}`);
          if (!(frame >= 0 && frame < 16)) throw new Error(`frame ${frame}`);
          if (!(Math.abs(pitch) < 1.2)) throw new Error(`pitch ${pitch}`);
        }
      }
      expect(flock.isGone).toBe(true);
      expect(touches.size).toBeLessThanOrEqual(flock.birds.length);
    }
  });

  it('only gulls and swallows touch the water', () => {
    const countTouches = (kind: BirdType) => {
      let touches = 0;
      for (let i = 0; i < 40; i++) {
        const flock = new BirdFlock(kind, LAKE);
        while (!flock.isGone) flock.update(STEP, () => touches++);
      }
      return touches;
    };
    expect(countTouches('swallow')).toBeGreaterThan(0);
    expect(countTouches('gull')).toBeGreaterThan(0);
    expect(countTouches('duck')).toBe(0);
    expect(countTouches('pigeon')).toBe(0);
  });

  it('every lake has its birds', () => {
    for (const lake of Object.values(LAKES))
      expect(lake.environment.birds?.length, lake.id).toBeGreaterThan(0);
  });
});

describe('DragonflyFlight', () => {
  const scene: IDragonflyScene = {
    ...LAKE,
    tipX: 500,
    tipY: 280,
    scale: 1,
    canFly: true,
    isCalm: true,
  };
  const noTouch = () => {};
  const runUntil = (
    flight: DragonflyFlight,
    state: DragonflyFlight['state'],
    around: IDragonflyScene,
    seconds: number,
  ): boolean => {
    for (let time = 0; time < seconds; time += STEP) {
      flight.update(STEP, around, noTouch);
      if (flight.state === state) return true;
    }
    return false;
  };

  it('comes by itself and sits down on the tip of the rod', () => {
    const flight = new DragonflyFlight();
    expect(runUntil(flight, 'perched', scene, 60)).toBe(true);
    flight.update(STEP, scene, noTouch);
    expect(flight).toMatchObject({ x: scene.tipX, y: scene.tipY });
  });

  it('does not sit there for ever', () => {
    const flight = new DragonflyFlight();
    runUntil(flight, 'perched', scene, 60);
    expect(runUntil(flight, 'darting', scene, 30)).toBe(true);
  });

  it('flies away when the rod is taken, from the rain and at dusk', () => {
    for (const change of [
      { isCalm: false },
      { canFly: false },
      { tipX: scene.tipX + 80 },
    ]) {
      const flight = new DragonflyFlight();
      runUntil(flight, 'perched', scene, 60);
      const around = { ...scene, ...change };
      flight.update(STEP, around, noTouch);
      expect(flight.state).toBe('darting');
      expect(runUntil(flight, 'away', around, 5)).toBe(true);
    }
  });

  it('does not come in the rain or to a rod at work', () => {
    for (const change of [{ canFly: false }, { isCalm: false }]) {
      const flight = new DragonflyFlight();
      const around = { ...scene, ...change };
      expect(runUntil(flight, 'darting', around, 120)).toBe(false);
    }
  });

  it('touches the water below the shore', () => {
    const places: number[] = [];
    const flight = new DragonflyFlight();
    for (let time = 0; time < 1200; time += STEP)
      flight.update(STEP, scene, (_, y) => places.push(y));
    expect(places.length).toBeGreaterThan(0);
    expect(Math.min(...places)).toBeGreaterThan(LAKE.shoreY);
    expect(Math.max(...places)).toBeLessThan(LAKE.height);
  });
});

describe('PredatorHunt', () => {
  const RIG = { x: 500, y: 420 };
  const watch = (minutes: number, isQuiet = true) => {
    const hunt = new PredatorHunt();
    const strikes: { time: number; x: number; y: number }[] = [];
    for (let time = 0; time < minutes * 60; time += STEP) {
      hunt.update(
        STEP,
        {
          ...LAKE,
          scale: 1,
          isTwilight: false,
          isQuiet,
          rig: RIG,
          findPlace: () => ({
            x: Math.random() * LAKE.width,
            y: LAKE.shoreY + Math.random() * (LAKE.height - LAKE.shoreY),
          }),
        },
        (x, y, power) => {
          if (power > 0.4) strikes.push({ time, x, y });
        },
      );
    }
    return { hunt, strikes };
  };

  it('strikes rarely and away from the rig', () => {
    const { hunt, strikes } = watch(60);
    const hunts = strikes.filter(
      ({ time }, i) => i === 0 || time - strikes[i - 1].time > 10,
    );
    expect(hunts.length).toBeGreaterThan(20);
    expect(hunts.length).toBeLessThan(80);
    expect(hunt.fry.length).toBeLessThan(20);
    for (const { x, y } of hunts) {
      expect(Math.hypot(x - RIG.x, y - RIG.y)).toBeGreaterThan(150);
      expect(y).toBeGreaterThan(LAKE.shoreY);
      expect(y).toBeLessThan(LAKE.height);
    }
  });

  it('does not distract from a bite and a fight', () => {
    expect(watch(10, false).strikes).toEqual([]);
  });
});
