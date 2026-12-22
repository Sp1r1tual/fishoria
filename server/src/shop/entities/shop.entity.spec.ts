import { ShopEntity } from './shop.entity';

type Deps = ConstructorParameters<typeof ShopEntity>;

describe('ShopEntity.executeBuyGearTx', () => {
  const setup = (profile: Record<string, unknown>, owned = 0) => {
    const tx = {
      $executeRaw: jest.fn().mockResolvedValue(1),
      playerProfile: {
        findUnique: jest.fn().mockResolvedValue(profile),
        update: jest.fn().mockResolvedValue(profile),
      },
      gearItem: {
        count: jest.fn().mockResolvedValue(owned),
        createMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const prisma = {
      ...tx,
      $transaction: (run: (client: typeof tx) => Promise<void>) => run(tx),
    };
    return { entity: new ShopEntity(prisma as unknown as Deps[0]), tx };
  };

  it('does not charge twice for the echo sounder', async () => {
    const { entity, tx } = setup({ money: 99999, hasEchoSounder: true });
    await expect(
      entity.executeBuyGearTx('profile', 100, 'echo_sounder', 'gadget', 1),
    ).rejects.toThrow('Echo sounder already owned');
    expect(tx.playerProfile.update).not.toHaveBeenCalled();
  });

  it('refuses a second copy of a free item', async () => {
    const { entity, tx } = setup({ money: 0 }, 1);
    await expect(
      entity.executeBuyGearTx('profile', 0, 'rod_starter', 'rod', 1, 1),
    ).rejects.toThrow('shop.errors.freeItemOwned');
    expect(tx.gearItem.createMany).not.toHaveBeenCalled();
  });

  it('sells a line with its full length', async () => {
    const { entity, tx } = setup({ money: 500 });
    await entity.executeBuyGearTx('profile', 150, 'line_mono', 'line', 1);
    expect(tx.gearItem.createMany).toHaveBeenCalledWith({
      data: [expect.objectContaining({ itemId: 'line_mono', meters: 300 })],
    });
  });
});
