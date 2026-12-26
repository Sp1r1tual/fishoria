import { Logger } from '@nestjs/common';

import { CatchDto } from './dto/catch.dto';
import { GameService } from './game.service';
import {
  FISH_SPECIES_LIMITS,
  LAKE_UNLOCK_LEVELS,
} from '../common/configs/fish.config';

import { STARTER_GEAR_ITEMS } from '../common/configs/starter-kit';

type Deps = ConstructorParameters<typeof GameService>;

const own = (...ids: string[]) =>
  ids.map((itemId) => ({
    uid: itemId,
    itemId,
    itemType: itemId.replace('lure_', 'hook_').split('_')[0],
    isBroken: false,
  }));

const STARTER_GEAR = own(...STARTER_GEAR_ITEMS.map(({ itemId }) => itemId));
const STRONGEST_GEAR = own(
  'rod_kraken',
  'rod_spinning_leviathan',
  'reel_poseidon',
  'line_nanofiber',
  'hook_kraken',
  'lure_wobbler_titan',
);

describe('GameService.catchFish', () => {
  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation();
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  const setup = (
    level: number,
    { hasFishedAt = false, gearItems = STARTER_GEAR, equipped = {} } = {},
  ) => {
    const executeCatchFishTx = jest.fn().mockResolvedValue(null);
    const profile = {
      id: 'profile',
      level,
      gearItems,
      equippedRodUid: null,
      equippedReelUid: null,
      equippedLineUid: null,
      equippedHookUid: null,
      ...equipped,
    };
    const cache = new Map<string, unknown>();
    const redis = {
      getCached: jest.fn((key: string) =>
        Promise.resolve(cache.get(key) ?? null),
      ),
      setCached: jest.fn((key: string, value: unknown) => {
        cache.set(key, value);
        return Promise.resolve();
      }),
    };
    const service = new GameService(
      {
        findUser: () => Promise.resolve({ id: 'user', language: 'en' }),
        findProfileWithGear: () => Promise.resolve(profile),
        hasFishedAt: () => Promise.resolve(hasFishedAt),
        executeCatchFishTx,
      } as unknown as Deps[0],
      redis as unknown as Deps[1],
    );
    return { service, executeCatchFishTx, redis };
  };

  it('tells what moderators have changed in the world', async () => {
    const { service, redis } = setup(1);
    expect(await service.getWorld()).toMatchObject({ shiftHours: 0 });
    redis.getCached.mockResolvedValue({ shiftHours: 5, weather: null });
    const world = await service.getWorld();
    expect(world.shiftHours).toBe(5);
    expect(Math.abs(world.now - Date.now())).toBeLessThan(1000);
  });

  const perch: CatchDto = {
    speciesId: 'perch',
    speciesName: 'Perch',
    weight: 0.2,
    length: 15,
    lakeId: 'forest_lake',
    lakeName: 'Forest Lake',
    baitUsed: 'worm',
    method: 'float',
  };
  const INVALID = 'game.errors.invalidCatch';

  it('accepts a normal catch and applies minimum wear', async () => {
    const { service, executeCatchFishTx } = setup(1);
    await service.catchFish('user', perch);
    const [, verified] = executeCatchFishTx.mock.calls[0];
    expect(verified).toMatchObject({ weight: 0.2, isTrash: false });
    expect(verified.rodDamage).toBeGreaterThan(0);
  });

  it.each<[string, Partial<CatchDto>]>([
    ['an unknown lake', { lakeId: 'nowhere' }],
    ['a species that does not live there', { speciesId: 'beluga' }],
    ['no weight', { weight: 0 }],
    [
      'more than the species can weigh',
      { weight: FISH_SPECIES_LIMITS.perch.maxWeight * 2 },
    ],
    ['a lure on a float rod', { baitUsed: 'lure_spoon' }],
  ])('rejects %s', async (_name, change) => {
    const { service, executeCatchFishTx } = setup(10);
    await expect(
      service.catchFish('user', { ...perch, ...change }),
    ).rejects.toThrow(INVALID);
    expect(executeCatchFishTx).not.toHaveBeenCalled();
  });

  it('accepts only lakes that are unlocked or were fished before', async () => {
    const unlockLevel = LAKE_UNLOCK_LEVELS.black_sea;
    const goby: CatchDto = { ...perch, speciesId: 'goby', lakeId: 'black_sea' };
    const weight = FISH_SPECIES_LIMITS.goby.maxWeight / 2;

    await expect(
      setup(unlockLevel - 1).service.catchFish('user', { ...goby, weight }),
    ).rejects.toThrow(INVALID);
    await expect(
      setup(unlockLevel).service.catchFish('user', { ...goby, weight }),
    ).resolves.not.toThrow();
    await expect(
      setup(1, { hasFishedAt: true }).service.catchFish('user', {
        ...goby,
        weight,
      }),
    ).resolves.not.toThrow();
  });

  describe('tackle', () => {
    const pike: CatchDto = {
      ...perch,
      speciesId: 'pike',
      baitUsed: 'lure_vibrotail',
      method: 'spinning',
    };

    it.each<[string, CatchDto]>([
      ['a float rod', perch],
      ['a spinning rod', { ...pike, weight: 2 }],
      // The starter line is made for 3 kg.
      ['a fish a little too heavy for it', { ...pike, weight: 5 }],
    ])('the starter kit is enough for %s', async (_name, body) => {
      const { service, executeCatchFishTx } = setup(1);
      await service.catchFish('user', body);
      expect(executeCatchFishTx).toHaveBeenCalled();
    });

    it.each<[string, CatchDto, typeof STARTER_GEAR]>([
      ['a fish far too heavy', { ...pike, weight: 9 }, STARTER_GEAR],
      ['no rod', perch, STARTER_GEAR.slice(2)],
      [
        'a broken reel',
        perch,
        STARTER_GEAR.map((item) => ({
          ...item,
          isBroken: item.itemType === 'reel',
        })),
      ],
      [
        'a lure the player does not have',
        { ...pike, weight: 2, baitUsed: 'lure_spoon' },
        STARTER_GEAR,
      ],
      [
        'a feeder without its hook',
        { ...perch, method: 'feeder' },
        STARTER_GEAR,
      ],
      [
        'a lure on the only, classic rod',
        { ...pike, weight: 2 },
        STARTER_GEAR.filter(({ itemId }) => itemId !== 'rod_spinning_basic'),
      ],
    ])('refuses %s', async (_name, body, gearItems) => {
      const { service, executeCatchFishTx } = setup(13, { gearItems });
      await expect(service.catchFish('user', body)).rejects.toThrow(INVALID);
      expect(executeCatchFishTx).not.toHaveBeenCalled();
    });

    it.each([
      [2.9, false],
      [3.1, true],
    ])('knows whether %s kg is over its limit', async (weight, isOver) => {
      const { service, executeCatchFishTx } = setup(1, {
        equipped: {
          equippedRodUid: 'rod_spinning_basic',
          equippedReelUid: 'reel_handmade',
          equippedLineUid: 'line_thread',
          equippedHookUid: 'lure_vibrotail',
        },
      });
      await service.catchFish('user', {
        ...pike,
        weight,
        tackleStrengthExceeded: !isOver,
      });
      const [, verified] = executeCatchFishTx.mock.calls[0];
      expect(verified.tackleStrengthExceeded).toBe(isOver);
    });
  });

  describe('bait', () => {
    it.each<[string, Partial<CatchDto>]>([
      ['that this fish does not take', { baitUsed: 'corn' }],
      ['that does not exist', { baitUsed: 'gold' }],
      [
        'a lure for a peaceful fish',
        {
          speciesId: 'roach',
          baitUsed: 'lure_vibrotail',
          method: 'spinning',
        },
      ],
    ])('refuses one %s', async (_name, change) => {
      const { service } = setup(1);
      await expect(
        service.catchFish('user', { ...perch, ...change }),
      ).rejects.toThrow(INVALID);
    });

    it('may be any for trash', async () => {
      const { service, executeCatchFishTx } = setup(1);
      await service.catchFish('user', {
        ...perch,
        speciesId: 'old_boot',
        weight: 0,
        baitUsed: 'corn',
      });
      expect(executeCatchFishTx).toHaveBeenCalled();
    });
  });

  describe('pace', () => {
    const TOO_FAST = 'game.errors.catchTooFast';
    const beluga: CatchDto = {
      ...perch,
      speciesId: 'beluga',
      lakeId: 'black_sea',
      weight: 100,
    };
    const fish = async (body: CatchDto, everySec: number, times: number) => {
      jest.useFakeTimers();
      const game = setup(13, { gearItems: STRONGEST_GEAR });
      let caught = 0;
      for (let i = 0; i < times; i++) {
        jest.setSystemTime(Date.now() + everySec * 1000);
        await game.service.catchFish('user', body).then(
          () => caught++,
          (error: Error) => expect(error.message).toBe(TOO_FAST),
        );
      }
      return caught;
    };

    it('lets the luckiest streaks through', async () => {
      expect(await fish(perch, 5, 500)).toBe(500);
      expect(await fish(beluga, 25, 200)).toBe(200);
      expect(await fish(beluga, 3, 2)).toBe(2);
    });

    it('does not let giants come one after another', async () => {
      // An hour of a catch every two seconds; an honest one takes 20 at best.
      const caught = await fish(beluga, 2, 1800);
      expect(caught).toBeGreaterThan(100);
      expect(caught).toBeLessThan(180);
    });

    it('does not count a catch that was not saved', async () => {
      const { service, executeCatchFishTx, redis } = setup(1);
      executeCatchFishTx.mockRejectedValue(new Error('no bait'));
      await expect(service.catchFish('user', perch)).rejects.toThrow();
      expect(redis.setCached).not.toHaveBeenCalled();
    });
  });
});
