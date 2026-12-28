import { Logger } from '@nestjs/common';

import { ChatService } from './chat.service';
import type { IChatUser } from './types/chat.types';

type Deps = ConstructorParameters<typeof ChatService>;

const user: IChatUser = {
  id: 'user-id-1',
  username: 'Fisher',
  avatar: null,
  role: 'PLAYER' as IChatUser['role'],
  level: 1,
};

describe('ChatService', () => {
  const createService = (redis: Record<string, jest.Mock>) =>
    new ChatService(
      {} as Deps[0],
      {
        attempt: async (
          action: () => Promise<unknown>,
          otherwise: () => unknown,
        ) => {
          try {
            return await action();
          } catch {
            return otherwise();
          }
        },
        ...redis,
      } as unknown as Deps[1],
    );

  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it('survives a Redis failure while storing a catch event', async () => {
    const onUnhandled = jest.fn();
    process.on('unhandledRejection', onUnhandled);
    const down = () => jest.fn().mockRejectedValue(new Error('Redis is down'));
    const service = createService({
      lpush: down(),
      ltrim: down(),
      hset: down(),
    });

    const event = service.createCatchEvent(user, {
      speciesName: 'Perch',
      weight: 1.5,
      lakeId: 'forest_lake',
      lakeName: 'Forest Lake',
      method: 'float',
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    process.off('unhandledRejection', onUnhandled);

    expect(event.type).toBe('system');
    expect(onUnhandled).not.toHaveBeenCalled();
  });

  it('talks on without Redis', async () => {
    const service = createService({});
    await expect(service.getLakeRoomState('sea')).resolves.toMatchObject({
      onlineCount: 0,
    });
    await expect(service.getHistory('sea')).resolves.toEqual({
      messages: [],
      events: [],
    });
    await expect(service.getAllLakesOnlineCount()).resolves.toEqual({});
    await expect(service.addOnlineUser('sea', user)).resolves.toBeUndefined();
    await expect(
      service.createChatMessage(user, 'sea', { text: 'hi' }),
    ).resolves.toMatchObject({ text: 'hi' });
  });

  it.each([
    ['PLAYER', 'msg_1_mine', true],
    ['PLAYER', 'msg_1_other', false],
    ['PLAYER', 'catch_1_mine', false],
    ['MODERATOR', 'msg_1_other', true],
    ['MODERATOR', 'catch_1_other', true],
    ['MODERATOR', 'msg_1_gone', false],
  ])('a %s deletes %s: %s', async (role, id, isAllowed) => {
    const lists: Record<string, object[]> = {
      chat: [
        { id: 'msg_1_mine', userId: user.id },
        { id: 'msg_1_other', userId: 'other' },
      ],
      system: [
        { id: 'catch_1_mine', userId: user.id },
        { id: 'catch_1_other', userId: 'other' },
      ],
    };
    const lrem = jest.fn().mockResolvedValue(1);
    const service = createService({
      lrem,
      lrange: jest.fn((key: string) =>
        Promise.resolve(lists[key.split(':').at(-1) ?? '']),
      ),
    });
    const who = { ...user, role: role as IChatUser['role'] };
    await expect(service.deleteMessage('sea', id, who)).resolves.toBe(
      isAllowed,
    );
    expect(lrem).toHaveBeenCalledTimes(isAllowed ? 1 : 0);
  });

  it('drops empty messages and messages sent too fast', async () => {
    const ok = () => jest.fn().mockResolvedValue(1);
    const service = createService({ lpush: ok(), ltrim: ok(), hset: ok() });
    const send = (text: string) =>
      service.createChatMessage(user, 'forest_lake', { text });

    await expect(send('   ')).resolves.toBeNull();
    await expect(send(' hi ')).resolves.toMatchObject({ text: 'hi' });
    await expect(send('again')).resolves.toBeNull();
  });
});
