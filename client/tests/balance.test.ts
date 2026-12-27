import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { BaitTypeType, IThrownGroundbait } from '@/common/types';
import {
  BAITS,
  BITE_DETECTION,
  CATCH_RESULT,
  ECONOMY,
  FISH_SPECIES,
  GROUNDBAITS,
  LAKES,
  SHOP_HOOKS,
  SHOP_LINES,
  SHOP_REELS,
  SHOP_RODS,
} from '@/common/configs/game';
import { getMedal } from '@/common/utils/fish.utils';
import { isLakeUnlocked } from '@/common/utils/lake.util';
import { Fish } from '@/game/domain/fish/Fish';
import {
  getGroundbaitMultiplier,
  getLureMultiplier,
  getPlaceScore,
} from '@/game/domain/mechanics/bite-factors';
import { detectSectorBite } from '@/game/domain/mechanics/SectorBiteDetection';
import { LakeScene } from '@/game/engine/scenes/LakeScene';
import { DepthSystem } from '@/game/engine/systems/DepthSystem';
import { SectorSystem } from '@/game/engine/systems/SectorSystem';
import { getDepthInArea, getWaterArea } from '@/game/utils/water-area';
import { TimeManager } from '@/game/managers/TimeManager';

const seedRandom = () => {
  let state = 1;
  vi.spyOn(Math, 'random').mockImplementation(() => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  });
};

describe('fish balance', () => {
  beforeEach(seedRandom);
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const cases = LAKES.flatMap((lake) =>
    (lake.fishSpawns.species ?? []).map((spawn) => ({ lake, spawn })),
  );

  it.each(cases)(
    '$spawn.speciesId bites in $lake.id',
    ({ lake, spawn: { speciesId, preferredDepthRange } }) => {
      const depthSystem = new DepthSystem(lake.depthMap);
      const sectors = new SectorSystem(
        lake.fishSpawns,
        lake.allowedCastArea,
        (nx, ny) => getDepthInArea(depthSystem, getWaterArea(lake), nx, ny),
        1280,
        720,
      );
      const spots = sectors
        .getGrid()
        .flat()
        .filter((s) => s !== null)
        .filter((s) => sectors.getSectorAt(s.nx, s.ny) === s)
        .sort(
          (a, b) =>
            (b.availability[speciesId] ?? 0) - (a.availability[speciesId] ?? 0),
        );
      const spot = spots[0];
      const hookDepthM = FISH_SPECIES[speciesId].layer?.endsWith('ottom')
        ? spot.depthM - 0.1
        : Math.min(
            spot.depthM,
            (preferredDepthRange.min + preferredDepthRange.max) / 2,
          );

      const bites = new Set<string | null>();
      for (let i = 0; i < 4000 && !bites.has(speciesId); i++) {
        const result = detectSectorBite({
          sectorSystem: sectors,
          follower: null,
          baitType: FISH_SPECIES[speciesId].preferredBaits[0],
          hookPixelX: spot.nx * 1280,
          hookPixelY: spot.ny * 720,
          canvasWidth: 1280,
          canvasHeight: 720,
          timeOfDay: 'evening',
          weather: 'cloudy',
          deltaTime: 5,
          hookDepthM,
          groundDepthM: spot.depthM,
          rigType: 'float',
          isMoving: false,
          isOnBottom: false,
          activeGroundbait: null,
          getPreferredDepthRange: (id) =>
            sectors.getConfigForSpecies(id)?.preferredDepthRange ?? {
              min: 0,
              max: 100,
            },
        });
        bites.add(result.biteSpeciesId);
      }
      expect(bites).toContain(speciesId);
    },
  );

  it.each(Object.values(FISH_SPECIES))(
    '$id: a usual catch is worth more than its bait',
    ({ weightRange: { min, max }, priceMultiplier, preferredBaits }) => {
      const usualShare = 1 / CATCH_RESULT.bigFishRarity;
      const weight = min + (max - min) * usualShare;
      const value = weight * ECONOMY.baseFishPricePerKg * priceMultiplier;
      const bait = Math.min(...preferredBaits.map((id) => BAITS[id].price));
      expect(value).toBeGreaterThan(bait * 1.5);
    },
  );

  describe('layers of the water', () => {
    const range = { min: 0, max: 100 };
    const at = (id: string, hookDepthM: number, groundDepthM: number) =>
      getPlaceScore(FISH_SPECIES[id], range, { hookDepthM, groundDepthM });

    it.each(['crayfish', 'turbot', 'ruffe'])('%s keeps on the bottom', (id) => {
      expect(at(id, 5, 5)).toBe(1);
      expect(at(id, 4.8, 5)).toBe(1);
      expect(at(id, 3.5, 5)).toBe(0);
    });

    it('carp comes to a higher bait less often', () => {
      expect(at('carp', 4.6, 5)).toBe(1);
      expect(at('carp', 2, 5)).toBeCloseTo(0.3);
      expect(at('roach', 2, 5)).toBe(1);
    });

    it.each(['asp', 'silver_carp', 'mullet'])(
      '%s seldom takes a bait from the bottom',
      (id) => {
        expect(at(id, 5, 5)).toBeCloseTo(0.25);
        expect(at(id, 4.5, 5)).toBe(1);
        // In the shallows the middle of the depth is enough.
        expect(at(id, 0.2, 0.4)).toBe(1);
      },
    );

    const sea = LAKES[LAKES.length - 1];
    const depthSystem = new DepthSystem(sea.depthMap);
    const sectors = new SectorSystem(
      sea.fishSpawns,
      sea.allowedCastArea,
      (nx, ny) => getDepthInArea(depthSystem, getWaterArea(sea), nx, ny),
      1280,
      720,
    );

    it('garfish hunts under the surface above any depth', () => {
      const spawn = sectors.getConfigForSpecies('garfish');
      if (!spawn) throw new Error('no garfish in the sea');
      const { preferredDepthRange } = spawn;
      const { garfish } = FISH_SPECIES;
      for (const [hookDepthM, score] of [
        [0.3, 1],
        [6, 0],
      ]) {
        expect(
          getPlaceScore(garfish, preferredDepthRange, {
            hookDepthM,
            groundDepthM: 9,
          }),
        ).toBe(score);
      }
      const all = sectors.getGrid().flat();
      expect(all.every((s) => !s || s.availability.garfish > 0)).toBe(true);
    });
  });

  it('keeps the pikes of the first lake within reach of the first tackle', () => {
    const pike = LAKES[0].fishSpawns.species?.find(
      ({ speciesId }) => speciesId === 'pike',
    );
    const weights = Array.from({ length: 500 }, () => {
      const fish = new Fish(FISH_SPECIES.pike, 0, 0);
      fish.generateWeight(pike?.maxWeight);
      return fish.weight;
    });
    expect(Math.max(...weights)).toBeLessThanOrEqual(5);
    const tooHeavy = weights.filter((kg) => kg > 3 * 1.3).length;
    expect(tooHeavy / weights.length).toBeLessThan(0.18);
  });

  it('gives a medal to few fish, and gold to hardly any', () => {
    const got = { bronze: 0, silver: 0, gold: 0 };
    const total = 20000;
    const { min, max } = FISH_SPECIES.carp.weightRange;
    for (let i = 0; i < total; i++) {
      const fish = new Fish(FISH_SPECIES.carp, 0, 0);
      fish.generateWeight();
      expect(fish.weight).toBeGreaterThanOrEqual(min);
      expect(fish.weight).toBeLessThanOrEqual(max);
      const medal = getMedal('carp', fish.weight);
      if (medal) got[medal]++;
    }
    const share = (count: number) => count / total;
    expect(share(got.bronze + got.silver + got.gold)).toBeLessThan(0.23);
    expect(share(got.silver + got.gold)).toBeLessThan(0.09);
    expect(share(got.gold)).toBeLessThan(0.02);
    expect(got.gold).toBeGreaterThan(0);
  });

  it.each([
    SHOP_RODS.filter((rod) => rod.rodCategory === 'float'),
    SHOP_RODS.filter((rod) => rod.rodCategory === 'spinning'),
    SHOP_REELS,
    SHOP_LINES,
    ...(['float', 'feeder', 'spinning'] as const).map((type) =>
      SHOP_HOOKS.filter((hook) => hook.rigType === type),
    ),
  ])('asks more for stronger tackle than for $id', (...items) => {
    const byStrength = [...items].sort((a, b) => a.maxWeight - b.maxWeight);
    const prices = byStrength.map((item) => item.price);
    expect(prices).toEqual([...new Set(prices)].sort((a, b) => a - b));
  });

  it('has something for a lure far from the shore of every lake', () => {
    for (const lake of LAKES) {
      const depthSystem = new DepthSystem(lake.depthMap);
      const sectors = new SectorSystem(
        lake.fishSpawns,
        lake.allowedCastArea,
        (nx, ny) => getDepthInArea(depthSystem, getWaterArea(lake), nx, ny),
        1280,
        720,
      );
      const far = sectors
        .getGrid()
        .flat()
        .filter((s) => s !== null && s.ny > 0.6 && s.ny < 0.8);
      const predators = far.map((sector) =>
        Object.entries(sector?.availability ?? {})
          .filter(([id]) => FISH_SPECIES[id].isPredator)
          .reduce((sum, [, chance]) => sum + chance, 0),
      );
      const mean = predators.reduce((a, b) => a + b, 0) / predators.length;
      expect(mean, lake.id).toBeGreaterThan(0.03);
    }
  });

  describe('waiting for a bite', () => {
    const config = FISH_SPECIES.roach;
    const check = (
      extra: Partial<Parameters<typeof detectSectorBite>[0]>,
      availability = 0.02,
    ) => {
      const seen = { bites: 0, touches: 0, silent: 0, species: new Set() };
      for (let i = 0; i < 4000; i++) {
        const result = detectSectorBite({
          sectorSystem: {
            getSectorAt: () => ({
              availabilityList: [[config.id, availability]],
            }),
          } as unknown as SectorSystem,
          follower: null,
          baitType: config.preferredBaits[0],
          hookPixelX: 1,
          hookPixelY: 1,
          canvasWidth: 2,
          canvasHeight: 2,
          timeOfDay: 'morning',
          weather: 'clear',
          deltaTime: 0.5,
          hookDepthM: 1,
          groundDepthM: 1.5,
          rigType: 'float',
          isMoving: false,
          isOnBottom: false,
          activeGroundbait: null,
          getPreferredDepthRange: () => ({ min: 0, max: 2 }),
          ...extra,
        });
        if (result.biteSpeciesId) seen.bites++;
        else if (result.progress > 0) seen.touches++;
        if (result.isSilent) seen.silent++;
        if (result.progressSpeciesId)
          seen.species.add(result.progressSpeciesId);
      }
      return seen;
    };

    it('grows more likely the longer the bait lies there', () => {
      const fresh = check({ waitingSec: 0 });
      const patient = check({ waitingSec: 600 });
      const count = (r: typeof fresh) => r.bites + r.touches;
      expect(count(patient)).toBeGreaterThan(count(fresh) * 2);
      expect(count(patient)).toBeLessThan(count(fresh) * 4);
    });

    it('lets the fish that touched the bait finish, and nobody else', () => {
      const result = check({ potentialBiterSpeciesId: 'perch' }, 1);
      expect([...result.species]).toEqual(['perch']);
      expect(result.touches / 4000).toBeCloseTo(
        BITE_DETECTION.followUpNibbleChance,
        1,
      );
    });

    it('knows when nobody can bite', () => {
      expect(check({}).silent).toBe(0);
      expect(check({ hookDepthM: 9 }).silent).toBe(4000);
      expect(check({ baitType: 'live_bait' }).silent).toBe(4000);
    });
  });

  it('lists the lakes in the order they open', () => {
    const levels = LAKES.map((lake) => lake.unlockLevel);
    expect(levels).toEqual([...new Set(levels)].sort((a, b) => a - b));
  });

  it('keeps a lake open to those who already fished there', () => {
    const sea = LAKES[LAKES.length - 1];
    const player = (level: number, lakeIds: string[] = []) =>
      ({
        level,
        lakeStats: lakeIds.map((lakeId) => ({ lakeId })),
      }) as Parameters<typeof isLakeUnlocked>[0];

    expect(isLakeUnlocked(player(sea.unlockLevel), sea)).toBe(true);
    expect(isLakeUnlocked(player(1), sea)).toBe(false);
    expect(isLakeUnlocked(player(1, ['forest_lake']), sea)).toBe(false);
    expect(isLakeUnlocked(player(1, [sea.id]), sea)).toBe(true);
  });
});

describe('lures', () => {
  const lures = SHOP_HOOKS.flatMap(({ id, lureType }) =>
    lureType ? [{ id, lureType }] : [],
  );

  it.each(lures)('$id works as a $lureType', ({ id, lureType }) => {
    const { pike } = FISH_SPECIES;
    expect(getLureMultiplier(pike, id)).toBe(pike.lureMultipliers?.[lureType]);
  });

  it('are a matter of taste', () => {
    const { eel, grayling, perch } = FISH_SPECIES;
    expect(getLureMultiplier(eel, 'lure_wobbler')).toBeLessThan(
      getLureMultiplier(perch, 'lure_wobbler') / 5,
    );
    expect(getLureMultiplier(grayling, 'lure_spoon')).toBeGreaterThan(1);
  });

  it('are set for every predator', () => {
    for (const { id, isPredator, lureMultipliers } of Object.values(
      FISH_SPECIES,
    )) {
      if (isPredator) expect(lureMultipliers, id).toBeDefined();
    }
  });

  it('do nothing for peaceful fish', () => {
    expect(getLureMultiplier(FISH_SPECIES.carp, 'lure_spoon')).toBe(0);
  });
});

describe('groundbait', () => {
  const { roach, pike, turbot } = FISH_SPECIES;

  it('brings only the fish that favour it', () => {
    const { vanillin } = GROUNDBAITS;
    expect(getGroundbaitMultiplier(roach, vanillin)).toBeGreaterThan(1);
    expect(getGroundbaitMultiplier(pike, vanillin)).toBe(1);
    expect(getGroundbaitMultiplier(turbot, vanillin)).toBe(1);
    expect(getGroundbaitMultiplier(roach, null)).toBe(1);
  });

  it.each(Object.keys(GROUNDBAITS))('%s has fish that favour it', (id) => {
    const fans = Object.values(FISH_SPECIES).filter(
      (species) => species.preferredGroundbait === id,
    );
    expect(fans.length).toBeGreaterThan(2);
  });

  describe('in the lake', () => {
    const createScene = () => {
      const onGroundbaitExpired = vi.fn();
      const scene = new LakeScene(
        LAKES[0],
        { onGroundbaitExpired } as unknown as ConstructorParameters<
          typeof LakeScene
        >[1],
        'game',
      );
      const inside = scene as unknown as {
        getWorkingGroundbait(): { id: string } | null;
        expireGroundbait(): void;
      };
      return { scene, inside, onGroundbaitExpired };
    };
    const portion = (change: Partial<IThrownGroundbait> = {}) => ({
      id: 'vanillin' as const,
      lakeId: LAKES[0].id,
      expiresAt: TimeManager.getGameTimeHours() + 4,
      ...change,
    });

    it('does nothing until it is thrown', () => {
      const { scene, inside } = createScene();
      expect(inside.getWorkingGroundbait()).toBeNull();

      scene.setThrownGroundbait(portion());
      expect(inside.getWorkingGroundbait()).toBe(GROUNDBAITS.vanillin);
    });

    it('does not reach another lake', () => {
      const { scene, inside } = createScene();
      scene.setThrownGroundbait(portion({ lakeId: LAKES[1].id }));
      expect(inside.getWorkingGroundbait()).toBeNull();
    });

    it('stops for good when its time is up', () => {
      const { scene, inside, onGroundbaitExpired } = createScene();
      scene.setThrownGroundbait(portion());
      inside.expireGroundbait();
      expect(onGroundbaitExpired).not.toHaveBeenCalled();

      scene.setThrownGroundbait(
        portion({ expiresAt: TimeManager.getGameTimeHours() - 0.1 }),
      );
      inside.expireGroundbait();
      inside.expireGroundbait();
      expect(onGroundbaitExpired).toHaveBeenCalledTimes(1);
      expect(inside.getWorkingGroundbait()).toBeNull();
    });
  });
});

it.each(Object.keys(BAITS))('some fish take %s', (id) => {
  expect(
    Object.values(FISH_SPECIES).some((species) =>
      species.preferredBaits.includes(id as BaitTypeType),
    ),
  ).toBe(true);
});
