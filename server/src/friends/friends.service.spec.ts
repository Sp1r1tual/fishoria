import { FriendsEntity } from './entities/friends.entity';
import { FriendsService } from './friends.service';

const ME = 'b-me';
const OTHER = 'a-other';

const player = (id: string) => ({
  id,
  username: id,
  avatar: null,
  role: 'PLAYER',
  profile: { level: 3 },
});

const row = (requestedById: string, acceptedAt: Date | null) => ({
  userAId: OTHER,
  userBId: ME,
  userA: player(OTHER),
  userB: player(ME),
  requestedById,
  acceptedAt,
});

describe('FriendsService', () => {
  const setUp = () => {
    const entity = {
      findAll: jest.fn().mockResolvedValue([]),
      find: jest.fn().mockResolvedValue(null),
      count: jest.fn().mockResolvedValue(0),
      create: jest.fn().mockResolvedValue(true),
      accept: jest.fn().mockResolvedValue(true),
      remove: jest.fn().mockResolvedValue(undefined),
      isPlayer: jest.fn().mockResolvedValue(true),
      isBlocked: jest.fn().mockResolvedValue(false),
      findBlocked: jest.fn().mockResolvedValue([]),
      findStats: jest.fn().mockResolvedValue([]),
      search: jest.fn().mockResolvedValue([]),
    };
    return {
      entity,
      service: new FriendsService(entity as unknown as FriendsEntity),
    };
  };

  it.each([
    ['friends', row(ME, new Date())],
    ['outgoing', row(ME, null)],
    ['incoming', row(OTHER, null)],
  ] as const)('puts the other player among %s', async (list, found) => {
    const { entity, service } = setUp();
    entity.findAll.mockResolvedValue([found]);

    const lists = await service.getFriends(ME);

    const other = {
      id: OTHER,
      username: OTHER,
      avatar: null,
      role: 'PLAYER',
      level: 3,
    };
    expect(lists).toEqual({
      friends: [],
      incoming: [],
      outgoing: [],
      blocked: [],
      [list]: [other],
    });
  });

  it('sends a request to a stranger', async () => {
    const { entity, service } = setUp();
    await service.add(ME, OTHER);
    expect(entity.create).toHaveBeenCalledWith(ME, OTHER);
    expect(entity.accept).not.toHaveBeenCalled();
  });

  it('agrees when the other one has asked first', async () => {
    const { entity, service } = setUp();
    entity.find.mockResolvedValue(row(OTHER, null));
    await service.add(ME, OTHER);
    expect(entity.create).not.toHaveBeenCalled();
    expect(entity.accept).toHaveBeenCalledWith(ME, OTHER);
  });

  it('agrees when both have asked at the same moment', async () => {
    const { entity, service } = setUp();
    entity.create.mockResolvedValue(false);
    await service.add(ME, OTHER);
    expect(entity.accept).toHaveBeenCalledWith(ME, OTHER);
  });

  it('refuses oneself, nobody and one friend too many', async () => {
    const { entity, service } = setUp();
    await expect(service.add(ME, ME)).rejects.toThrow('friends.errors.self');

    entity.isPlayer.mockResolvedValueOnce(false);
    await expect(service.add(ME, OTHER)).rejects.toThrow(
      'friends.errors.notFound',
    );

    entity.count.mockResolvedValueOnce(100);
    await expect(service.add(ME, OTHER)).rejects.toThrow(
      'friends.errors.limit',
    );
    expect(entity.create).not.toHaveBeenCalled();
  });

  it('takes no request when one of the two has blocked the other', async () => {
    const { entity, service } = setUp();
    entity.isBlocked.mockResolvedValue(true);
    await expect(service.add(ME, OTHER)).rejects.toThrow(
      'friends.errors.unavailable',
    );
    expect(entity.create).not.toHaveBeenCalled();
  });

  it('shows the catches of friends only', async () => {
    const { entity, service } = setUp();
    for (const known of [null, row(OTHER, null)]) {
      entity.find.mockResolvedValue(known);
      await expect(service.getStats(ME, OTHER)).rejects.toThrow(
        'friends.errors.notFriends',
      );
    }
    expect(entity.findStats).not.toHaveBeenCalled();

    entity.find.mockResolvedValue(row(OTHER, new Date()));
    await service.getStats(ME, OTHER);
    expect(entity.findStats).toHaveBeenCalledWith(OTHER);
  });

  it('does not accept a request that was taken back', async () => {
    const { entity, service } = setUp();
    entity.accept.mockResolvedValue(false);
    await expect(service.accept(ME, OTHER)).rejects.toThrow(
      'friends.errors.noRequest',
    );

    entity.find.mockResolvedValue(row(OTHER, new Date()));
    await expect(service.accept(ME, OTHER)).resolves.toBeDefined();
  });
});
