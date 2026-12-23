import { describe, expect, it } from 'vitest';

import { SHOP_RODS } from '@/common/configs/game';

import {
  getHandleLength,
  getReelSeat,
  getRodGuides,
  ROD_HALF_WIDTH,
  ROD_LENGTH,
  ROD_LOOKS,
} from '@/game/engine/rendering/rod-textures';

describe('rods on the lake', () => {
  const ids = SHOP_RODS.map((rod) => rod.id);

  it('has its own look for every rod of the shop', () => {
    expect(Object.keys(ROD_LOOKS).sort()).toEqual([...ids].sort());
    const looks = ids.map((id) => JSON.stringify(ROD_LOOKS[id]));
    expect(new Set(looks).size).toBe(ids.length);
  });

  it.each(ids)('%s has guides from the handle to the tip', (id) => {
    const guides = getRodGuides(id);
    const places = guides.map((guide) => guide.at);

    expect(places).toEqual([...places].sort((a, b) => a - b));
    expect(places[0]).toBeGreaterThan(getHandleLength(id));
    expect(places.at(-1)).toBe(ROD_LENGTH);
    expect(getReelSeat(id).at).toBeLessThan(getHandleLength(id));
  });

  it.each(ids)('%s fits in its picture', (id) => {
    getRodGuides(id).forEach(({ offset, radius }) =>
      expect(offset + radius).toBeLessThan(ROD_HALF_WIDTH - 0.5),
    );
  });

  it('shows the first rod for an unknown one', () => {
    expect(getRodGuides('rod_of_the_future')).toEqual(getRodGuides(ids[0]));
  });
});
