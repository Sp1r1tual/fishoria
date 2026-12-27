import { describe, expect, it, vi } from 'vitest';

import { LineRope } from '@/game/engine/entities/LineRope';

const ENDS = {
  tip: { x: 100, y: 60 },
  knot: { x: 330, y: 250 },
  nearY: 280,
  scale: 0.75,
};
const STRAIGHT = Math.hypot(230, 190);
const STEP = 1 / 60;

const createRope = () => {
  const onDrip = vi.fn();
  const rope = new LineRope(onDrip);
  const play = (sec: number, slack: number, knot = ENDS.knot, step = STEP) => {
    for (let time = 0; time < sec; time += step) {
      rope.update(step, { ...ENDS, knot, slack });
    }
  };
  return { rope, onDrip, play };
};

const getLength = ({ points }: LineRope) =>
  points
    .slice(1)
    .reduce(
      (sum, { x, y }, i) => sum + Math.hypot(x - points[i].x, y - points[i].y),
      0,
    );

/** How far the line is from the straight way between its ends. */
const getSag = ({ points }: LineRope) => {
  const { tip, knot } = ENDS;
  return Math.max(
    ...points.map(
      ({ x, y }) =>
        Math.abs(
          (knot.x - tip.x) * (y - tip.y) - (knot.y - tip.y) * (x - tip.x),
        ) / STRAIGHT,
    ),
  );
};

describe('LineRope', () => {
  it('is tied to the rod and to the float', () => {
    const { rope, play } = createRope();
    play(2, 0.4);
    expect(rope.points[0]).toEqual(ENDS.tip);
    expect(rope.points.at(-1)).toEqual(ENDS.knot);
  });

  it('hangs when it is loose and is straight when it is tight', () => {
    const { rope, play } = createRope();
    play(4, 0.5);
    expect(getSag(rope)).toBeGreaterThan(25);
    expect(getLength(rope)).toBeGreaterThan(STRAIGHT * 1.05);

    play(2, 0);
    expect(getSag(rope)).toBeLessThan(5);
    expect(getLength(rope)).toBeLessThan(STRAIGHT * 1.02);
  });

  it('lies on the water, but does not go under it', () => {
    const { rope, play } = createRope();
    play(5, 0.9);
    const lowest = Math.max(...rope.points.map(({ y }) => y));
    expect(lowest).toBeGreaterThan(ENDS.knot.y);
    expect(lowest).toBeLessThan(ENDS.nearY + 8);
  });

  it('loses drops when a strike takes it off the water', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const { onDrip, play } = createRope();
    play(4, 0.8);
    onDrip.mockClear();
    play(0.5, 0);
    expect(onDrip).toHaveBeenCalled();
    for (const [, , fall] of onDrip.mock.calls) {
      expect(fall).toBeGreaterThan(0);
    }
    vi.restoreAllMocks();
  });

  it('comes to the same rest at any frame rate', () => {
    const [slow, fast] = [1 / 24, 1 / 120].map((step) => {
      const { rope, play } = createRope();
      play(6, 0.4, ENDS.knot, step);
      return getSag(rope);
    });
    expect(Math.abs(slow - fast)).toBeLessThan(4);
  });

  it('is a new line after a far cast', () => {
    const { rope, play } = createRope();
    play(1, 0.4);
    const knot = { x: 600, y: 230 };
    play(STEP, 0.4, knot);
    const { x, y } = rope.points[11];
    expect(Math.hypot(x - 350, y - 145)).toBeLessThan(90);
  });
});
