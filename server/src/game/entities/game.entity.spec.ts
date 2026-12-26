import { PlayerProfile } from '@prisma/client';

import { GameEntity, type VerifiedCatch } from './game.entity';

type Deps = ConstructorParameters<typeof GameEntity>;

describe('GameEntity.executeCatchFishTx', () => {
  const setup = (lastCatchSecAgo: number) => {
    const caughtAt = Date.now() - lastCatchSecAgo * 1000;
    const create = jest.fn();
    const tx = {
      $executeRaw: jest.fn(),
      fishCatch: {
        findFirst: ({ where }: { where: { caughtAt: { gte: Date } } }) =>
          Promise.resolve(
            caughtAt >= where.caughtAt.gte.getTime() ? { id: 'last' } : null,
          ),
        deleteMany: jest.fn(),
        create,
      },
      lakeStatistic: { findFirst: () => Promise.resolve(null) },
      consumableItem: {
        findFirst: () => Promise.resolve({ id: 'worm' }),
        updateMany: jest.fn(),
      },
      playerProfile: { findUnique: () => Promise.resolve(null) },
    };
    const entity = new GameEntity(
      {
        ...tx,
        $transaction: (run: (client: typeof tx) => Promise<void>) => run(tx),
      } as unknown as Deps[0],
      { updateQuestProgress: jest.fn() } as unknown as Deps[1],
      { checkAndAssignCatchAchievements: jest.fn() } as unknown as Deps[2],
      { addXp: jest.fn() } as unknown as Deps[3],
    );
    const catchFish = () =>
      entity.executeCatchFishTx(
        { id: 'profile' } as PlayerProfile,
        { baitUsed: 'worm', isTrash: true } as VerifiedCatch,
        10,
      );
    return { catchFish, create };
  };

  it('accepts the quickest honest catch', async () => {
    const { catchFish, create } = setup(2.8);
    await catchFish();
    expect(create).toHaveBeenCalled();
  });

  it('refuses catches one right after another', async () => {
    const { catchFish, create } = setup(1);
    await expect(catchFish()).rejects.toThrow('game.errors.catchTooFast');
    expect(create).not.toHaveBeenCalled();
  });
});
