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
    new ChatService({} as Deps[0], redis as unknown as Deps[1]);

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
    // Unhandled rejections are reported once the microtask queue is empty.
    await new Promise((resolve) => setTimeout(resolve, 20));
    process.off('unhandledRejection', onUnhandled);

    expect(event.type).toBe('system');
    expect(onUnhandled).not.toHaveBeenCalled();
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
