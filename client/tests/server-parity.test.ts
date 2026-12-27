import { describe, expect, it } from 'vitest';

import {
  BAITS,
  CATCH_RESULT,
  ECONOMY,
  EXPERIENCE,
  FISH_SPECIES,
  GROUNDBAITS,
  LAKES,
  SHOP_GADGETS,
  SHOP_HOOKS,
  SHOP_LINES,
  SHOP_REELS,
  SHOP_RODS,
} from '@/common/configs/game';
import { DAILY_REWARDS } from '@/common/configs/game/daily-rewards.config';
import { getXpNeededForLevel } from '@/common/utils/experience.util';
import { getLureMultiplier } from '@/game/domain/mechanics/bite-factors';

import * as serverFish from '../../server/src/common/configs/fish.config';
import * as serverGame from '../../server/src/common/configs/game.config';
import * as serverPrices from '../../server/src/common/configs/prices.config';
import * as serverTackle from '../../server/src/common/configs/tackle.config';
import { DAILY_REWARDS as SERVER_DAILY_REWARDS } from '../../server/src/common/configs/daily-rewards.config';
import { getXpNeededForLevel as serverXpNeeded } from '../../server/src/player/utils/player-experience.util';

/**
 * The server keeps its own copy of the game configs and checks every purchase
 * and catch against it. When the copies drift apart, players see one price and
 * pay another, or lose a fish the server does not accept.
 */
describe('client and server configs match', () => {
  const shopItems = [
    ...Object.values(BAITS).map((i) => ({ ...i, type: 'bait' })),
    ...Object.values(GROUNDBAITS)
      .filter((i) => i.id !== 'none')
      .map((i) => ({ ...i, type: 'groundbait' })),
    ...SHOP_RODS.map((i) => ({ ...i, type: 'rod' })),
    ...SHOP_REELS.map((i) => ({ ...i, type: 'reel' })),
    ...SHOP_LINES.map((i) => ({ ...i, type: 'line' })),
    ...SHOP_HOOKS.map((i) => ({ ...i, type: 'hook' })),
    ...SHOP_GADGETS.map((i) => ({
      ...i,
      type: i.id === 'repair_kit' ? 'repair_kit' : 'gadget',
    })),
  ];

  it.each(shopItems)('$id: price and type', ({ id, price, type }) => {
    expect(serverPrices.getShopItemType(id)).toBe(type);
    expect(serverPrices.getItemPrice(id)).toBe(price);
  });

  it.each(Object.values(FISH_SPECIES))('$id: weight and value', (species) => {
    const { min, max } = species.weightRange;
    expect(serverFish.FISH_SPECIES_LIMITS[species.id]).toEqual({
      minWeight: min,
      maxWeight: max,
    });
    expect(serverPrices.FISH_SPECIES_MULTIPLIERS[species.id] ?? 1).toBe(
      species.priceMultiplier ?? 1,
    );
    expect(serverPrices.getFishSellPrice(species.id, max)).toBe(
      Math.ceil(
        max * ECONOMY.baseFishPricePerKg * (species.priceMultiplier ?? 1),
      ),
    );
  });

  it.each([...SHOP_RODS, ...SHOP_REELS, ...SHOP_LINES, ...SHOP_HOOKS])(
    '$id: what it is made for',
    (item) => {
      expect(serverTackle.TACKLE_MAX_WEIGHT[item.id]).toBe(item.maxWeight);
      if ('rigType' in item) {
        expect(serverTackle.getRigType(item.id)).toBe(item.rigType);
      }
      if ('rodCategory' in item) {
        expect(serverTackle.isSpinningRod(item.id)).toBe(
          item.rodCategory === 'spinning',
        );
      }
    },
  );

  it.each(Object.values(FISH_SPECIES))('$id: what it takes', (species) => {
    expect(serverFish.FISH_BAITS[species.id]).toEqual(species.preferredBaits);
    expect(serverFish.PREDATORS_ON_LURES.has(species.id)).toBe(
      SHOP_HOOKS.some(
        ({ id, rigType }) =>
          rigType === 'spinning' && getLureMultiplier(species, id) > 0,
      ),
    );
  });

  it('has the same fish on both sides', () => {
    expect(Object.keys(serverFish.FISH_SPECIES_LIMITS).sort()).toEqual(
      Object.keys(FISH_SPECIES).sort(),
    );
  });

  it.each(LAKES)('$id: species and unlock level', (lake) => {
    const species = (lake.fishSpawns.species ?? []).map((s) => s.speciesId);
    expect([...serverFish.LAKE_SPECIES[lake.id]].sort()).toEqual(
      [...species].sort(),
    );
    expect(serverFish.LAKE_UNLOCK_LEVELS[lake.id]).toBe(lake.unlockLevel);
  });

  it('has the same lakes, rewards, experience and trash', () => {
    const lakeIds = LAKES.map((l) => l.id).sort();
    expect(Object.keys(serverFish.LAKE_SPECIES).sort()).toEqual(lakeIds);
    expect(Object.keys(serverFish.LAKE_UNLOCK_LEVELS).sort()).toEqual(lakeIds);

    expect(SERVER_DAILY_REWARDS).toEqual(DAILY_REWARDS);
    expect(serverGame.EXPERIENCE).toEqual(EXPERIENCE);
    expect(serverGame.TRASH_ITEMS).toEqual(CATCH_RESULT.trashItems);
    expect(serverFish.TROPHY_WEIGHT_RATIO).toBe(CATCH_RESULT.medals.bronze);
    expect(serverFish.CATCH_LENGTH).toMatchObject({
      minLength: CATCH_RESULT.minLength,
      lengthPerKg: CATCH_RESULT.lengthPerKg,
      lengthJitter: CATCH_RESULT.lengthJitter,
    });
    for (let level = 1; level <= 50; level++) {
      expect(serverXpNeeded(level)).toBe(getXpNeededForLevel(level));
    }
  });
});
