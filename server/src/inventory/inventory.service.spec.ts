import { InventoryService } from './inventory.service';

type Deps = ConstructorParameters<typeof InventoryService>;

const GEAR: Record<string, { itemId: string; itemType: string }> = {
  'rod-float': { itemId: 'rod_basic', itemType: 'rod' },
  'rod-spin': { itemId: 'rod_spinning_basic', itemType: 'rod' },
  'line-1': { itemId: 'line_mono', itemType: 'line' },
  'hook-1': { itemId: 'hook_iron', itemType: 'hook' },
  'lure-1': { itemId: 'lure_spoon', itemType: 'hook' },
};

describe('InventoryService.equipGear', () => {
  const setup = (profile: Record<string, unknown>) => {
    const updateProfile = jest.fn().mockResolvedValue(undefined);
    const entity = {
      findProfile: jest.fn().mockResolvedValue({ id: 'profile', ...profile }),
      findGearItem: (uid: string, _profileId: string, type?: string) => {
        const item = GEAR[uid];
        return Promise.resolve(
          item && (!type || item.itemType === type) ? { uid, ...item } : null,
        );
      },
      findGearByItemId: (_profileId: string, itemId: string) =>
        Promise.resolve(
          Object.values(GEAR).find((g) => g.itemId === itemId) ?? null,
        ),
      updateProfile,
    };
    const service = new InventoryService(
      entity as unknown as Deps[0],
      { getProfile: jest.fn().mockResolvedValue({}) } as unknown as Deps[1],
    );
    return { service, updateProfile };
  };

  const lostLastLure = {
    equippedRodUid: 'rod-spin',
    equippedHookUid: null,
    activeBait: 'lure_spoon',
  };

  it('lets the player put on a new line after losing the last lure', async () => {
    const { service, updateProfile } = setup(lostLastLure);
    await service.equipGear('user', [{ targetType: 'line', uid: 'line-1' }]);
    expect(updateProfile).toHaveBeenCalledWith('profile', {
      equippedLineUid: 'line-1',
    });
  });

  it('accepts a lure together with its hook slot', async () => {
    const { service } = setup(lostLastLure);
    await expect(
      service.equipGear('user', [
        { targetType: 'hook', uid: 'lure-1' },
        { targetType: 'bait', targetId: 'lure_spoon' },
      ]),
    ).resolves.toBeDefined();
  });

  it('rejects bait that the rod cannot use', async () => {
    const spinning = setup(lostLastLure).service;
    await expect(
      spinning.equipGear('user', [{ targetType: 'bait', targetId: 'worm' }]),
    ).rejects.toThrow('Spinning rod can only use lures');

    const classic = setup({
      equippedRodUid: 'rod-float',
      equippedHookUid: 'hook-1',
      activeBait: 'worm',
    }).service;
    await expect(
      classic.equipGear('user', [
        { targetType: 'bait', targetId: 'lure_spoon' },
      ]),
    ).rejects.toThrow('Classic rod cannot use lures');
  });

  it('takes a bait picked before a spinning rod, when there are no lures', async () => {
    const { service, updateProfile } = setup({
      equippedRodUid: 'rod-float',
      equippedHookUid: 'hook-1',
      activeBait: 'worm',
    });
    await service.equipGear('user', [
      { targetType: 'bait', targetId: 'bread' },
      { targetType: 'rod', uid: 'rod-spin' },
    ]);
    expect(updateProfile).toHaveBeenCalledWith('profile', {
      activeBait: 'bread',
      equippedRodUid: 'rod-spin',
    });
  });

  it('rejects a lure that does not match the equipped hook', async () => {
    const { service } = setup({ ...lostLastLure, equippedHookUid: 'hook-1' });
    await expect(
      service.equipGear('user', [
        { targetType: 'bait', targetId: 'lure_spoon' },
      ]),
    ).rejects.toThrow('Selection must match equipped lure hook');
  });

  it('rejects an item of another type or an unknown one', async () => {
    const { service } = setup(lostLastLure);
    await expect(
      service.equipGear('user', [{ targetType: 'reel', uid: 'line-1' }]),
    ).rejects.toThrow('Item not found in inventory');
  });
});
