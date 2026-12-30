import { describe, expect, it } from 'vitest';

import {
  BAITS,
  FISH_SPECIES,
  GROUNDBAITS,
  LAKES,
  SHOP_GADGETS,
  SHOP_HOOKS,
  SHOP_LINES,
  SHOP_REELS,
  SHOP_RODS,
} from '@/common/configs/game';
import type { ILakeStatMetadata } from '@/common/types';
import { getAllFish, getLakeFish } from '@/common/utils/lake.util';
import { getTrophies } from '@/common/utils/trophy.util';

const isAscending = (values: number[]) =>
  values.every((value, i) => i === 0 || value >= values[i - 1]);

const getIds = (trophies: ReturnType<typeof getTrophies>) =>
  trophies.map(({ speciesId }) => speciesId);

describe('the order of things', () => {
  it.each(LAKES)('$id: the heaviest fish has the main place', (lake) => {
    const weights = getLakeFish(lake).map(({ maxWeight }) => maxWeight);
    expect(isAscending(weights.toReversed())).toBe(true);
    expect(getTrophies(lake)[0].speciesId).toBe(
      getLakeFish(lake)[0].species.id,
    );
  });

  it('does not move the trophies after a new record', () => {
    const [lake] = LAKES;
    const ids = getIds(getTrophies(lake));
    const stats = { records: { [String(ids.at(-1))]: 90 } } as unknown;
    expect(getIds(getTrophies(lake, stats as ILakeStatMetadata))).toEqual(ids);
  });

  it('opens the guide with the fish of the first lake, and has them all', () => {
    const fish = getAllFish();
    expect(fish[0]).toBe(getLakeFish(LAKES[0])[0].species);
    expect(fish).toHaveLength(Object.keys(FISH_SPECIES).length);
  });

  it('has the lakes as they open', () => {
    expect(isAscending(LAKES.map(({ unlockLevel }) => unlockLevel))).toBe(true);
  });

  it.each([
    ['classic rods', SHOP_RODS.filter((r) => r.rodCategory !== 'spinning')],
    ['spinning rods', SHOP_RODS.filter((r) => r.rodCategory === 'spinning')],
    ['reels', SHOP_REELS],
    ['lines', SHOP_LINES],
    ...['float', 'feeder', 'spinning'].map(
      (kind) =>
        [
          `${kind} hooks`,
          SHOP_HOOKS.filter(({ rigType }) => rigType === kind),
        ] as const,
    ),
    ['gadgets', SHOP_GADGETS],
    ['baits', Object.values(BAITS)],
    ['groundbaits', Object.values(GROUNDBAITS)],
  ] as const)('sells %s from the cheapest', (_, items) => {
    expect(items.length).toBeGreaterThan(0);
    expect(isAscending(items.map(({ price }) => price))).toBe(true);
  });

  it('does not mix the kinds of hooks', () => {
    const kinds = SHOP_HOOKS.map(({ rigType }) => rigType);
    const changes = kinds.filter((kind, i) => i > 0 && kind !== kinds[i - 1]);
    expect(changes).toEqual(['feeder', 'spinning']);
  });
});
