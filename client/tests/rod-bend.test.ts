import { describe, expect, it } from 'vitest';

import { BEND_PIECES, RodBend } from '@/game/engine/entities/RodBend';
import { getRodTaper } from '@/game/engine/rendering/rod-textures';

const BASE = { baseX: 400, baseY: 600, scale: 1 };

const bend = (tension: number, hookX = 580, hookY = 480) => {
  const rod = new RodBend();
  rod.setModel(280, 52, getRodTaper('rod_basic'));
  for (let i = 0; i < 120; i++)
    rod.update(1 / 60, { ...BASE, hookX, hookY, tension });
  return rod.nodes;
};

type NodesType = ReturnType<typeof bend>;

const getWay = (nodes: NodesType, i: number) =>
  Math.atan2(nodes[i + 1].y - nodes[i].y, nodes[i + 1].x - nodes[i].x);

/** How much the rod turns between two of its places. */
const getTurn = (nodes: NodesType, from: number, to: number) =>
  Math.abs(getWay(nodes, to) - getWay(nodes, from));

describe('the bend of a rod', () => {
  it('has none without a pull', () => {
    expect(getTurn(bend(0), 0, 26)).toBeLessThan(0.001);
  });

  it('starts at the tip and goes down to the handle with the pull', () => {
    const [weak, strong] = [bend(0.15), bend(0.9)];
    expect(getTurn(weak, 14, 26)).toBeGreaterThan(3 * getTurn(weak, 0, 12));
    expect(getTurn(strong, 0, 12)).toBeGreaterThan(4 * getTurn(weak, 0, 12));
  });

  it('turns the tip along the line, and never past it', () => {
    for (const [hookX, hookY] of [
      [580, 480],
      [700, 400],
      [280, 480],
    ]) {
      const angles = [0.2, 0.5, 1].map((tension) => {
        const nodes = bend(tension, hookX, hookY);
        const tip = nodes[nodes.length - 1];
        const line = Math.atan2(hookY - tip.y, hookX - tip.x);
        const off = Math.abs(getWay(nodes, nodes.length - 2) - line);
        return Math.min(off, 2 * Math.PI - off);
      });
      expect(angles[1]).toBeLessThan(angles[0]);
      expect(angles[2]).toBeLessThan(angles[1]);
      expect(angles[2]).toBeLessThan(0.35);
    }
  });

  it('bends to the side the fish is on', () => {
    const tipX = (hookX: number) => bend(0.7, hookX)[BEND_PIECES].x;
    expect(tipX(580)).toBeGreaterThan(BASE.baseX);
    expect(tipX(220)).toBeLessThan(BASE.baseX);
  });
});
