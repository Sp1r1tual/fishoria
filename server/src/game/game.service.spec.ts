import { CatchDto } from './dto/catch.dto';
import { GameService } from './game.service';
import {
  FISH_SPECIES_LIMITS,
  LAKE_UNLOCK_LEVELS,
} from '../common/configs/fish.config';

type Deps = ConstructorParameters<typeof GameService>;

describe('GameService.catchFish', () => {
  const setup = (level: number, hasFishedAt = false) => {
    const executeCatchFishTx = jest.fn().mockResolvedValue(null);
    const service = new GameService({
      findUser: () => Promise.resolve({ id: 'user', language: 'en' }),
      findProfile: () => Promise.resolve({ id: 'profile', level }),
      hasFishedAt: () => Promise.resolve(hasFishedAt),
      executeCatchFishTx,
    } as unknown as Deps[0]);
    return { service, executeCatchFishTx };
  };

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
      setup(1, true).service.catchFish('user', { ...goby, weight }),
    ).resolves.not.toThrow();
  });
});
