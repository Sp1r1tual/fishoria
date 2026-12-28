import type { ConfigService } from '@nestjs/config';

import { ClosureService } from './closure.service';

type Deps = ConstructorParameters<typeof ClosureService>;

const MINUTE = 60_000;
const START = Date.UTC(2027, 0, 10, 12);
const TEXTS = { messageUk: 'Нова водойма', messageEn: 'A new lake' };

const createRedis = () => {
  const saved = new Map<string, unknown>();
  const redis = {
    isDown: false,
    get: jest.fn((key: string) => Promise.resolve(saved.get(key) ?? null)),
    set: jest.fn((key: string, value: unknown) => {
      if (redis.isDown) return Promise.reject(new Error('down'));
      saved.set(key, value);
      return Promise.resolve('OK');
    }),
    del: jest.fn((key: string) => Promise.resolve(saved.delete(key))),
    attempt: (action: () => unknown, otherwise: () => unknown) =>
      redis.isDown ? otherwise() : action(),
  };
  return redis;
};

const createServer = (
  redis: ReturnType<typeof createRedis>,
  env = 'production',
) =>
  new ClosureService(
    redis as unknown as Deps[0],
    { get: () => env } as unknown as ConfigService,
  );

describe('ClosureService', () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(START);
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('closes the game on every server, and opens it again', async () => {
    const redis = createRedis();
    const [mine, other] = [createServer(redis), createServer(redis)];
    await expect(other.isClosed()).resolves.toBe(false);

    await mine.close({ startsInMinutes: 0, lastsMinutes: 30, ...TEXTS });
    await expect(mine.isClosed()).resolves.toBe(true);
    jest.advanceTimersByTime(5000);
    await expect(other.getStatus()).resolves.toEqual({
      ...TEXTS,
      startsAt: START,
      endsAt: START + 30 * MINUTE,
      closesInMs: 0,
      isClosed: true,
    });

    await other.open();
    jest.advanceTimersByTime(5000);
    await expect(mine.getStatus()).resolves.toBeNull();
  });

  it('lets the players finish when it is planned ahead', async () => {
    const service = createServer(createRedis());
    await service.close({ startsInMinutes: 15, lastsMinutes: 60, ...TEXTS });
    await expect(service.getStatus()).resolves.toMatchObject({
      isClosed: false,
      closesInMs: 15 * MINUTE,
      endsAt: START + 75 * MINUTE,
    });
    jest.advanceTimersByTime(MINUTE);
    await service.close({ messageUk: 'Інший текст', messageEn: '' });
    await expect(service.getStatus()).resolves.toMatchObject({
      messageUk: 'Інший текст',
      closesInMs: 14 * MINUTE,
      endsAt: START + 75 * MINUTE,
    });
    jest.advanceTimersByTime(14 * MINUTE);
    await expect(service.isClosed()).resolves.toBe(true);
  });

  it('changes what is told without closing the game anew', async () => {
    const service = createServer(createRedis());
    await service.close({ startsInMinutes: 0, lastsMinutes: 30, ...TEXTS });
    jest.advanceTimersByTime(20 * MINUTE);

    const changed = await service.close({
      startsInMinutes: 5,
      messageUk: 'Ще трохи',
      messageEn: '',
    });
    expect(changed).toMatchObject({
      isClosed: true,
      startsAt: START,
      endsAt: START + 30 * MINUTE,
      messageUk: 'Ще трохи',
    });

    const longer = { startsInMinutes: 0, lastsMinutes: 60, ...TEXTS };
    await expect(service.close(longer)).resolves.toMatchObject({
      endsAt: START + 80 * MINUTE,
    });
    await expect(
      service.close({ ...longer, lastsMinutes: 0 }),
    ).resolves.toMatchObject({ endsAt: null });
  });

  it('asks Redis once for many requests', async () => {
    const redis = createRedis();
    const service = createServer(redis);
    await Promise.all([service.isClosed(), service.isClosed()]);
    await service.isClosed();
    expect(redis.get).toHaveBeenCalledTimes(1);
  });

  it('stays closed without Redis, and does not pretend to change', async () => {
    const redis = createRedis();
    const service = createServer(redis);
    await service.close({ startsInMinutes: 0, ...TEXTS });
    redis.isDown = true;
    jest.advanceTimersByTime(MINUTE);
    await expect(service.isClosed()).resolves.toBe(true);
    await expect(
      service.close({ startsInMinutes: 0, messageUk: 'x', messageEn: '' }),
    ).rejects.toThrow('admin.errors.closureNotSaved');
    await expect(service.getStatus()).resolves.toMatchObject(TEXTS);
  });

  it('on a local server does not close the real game', async () => {
    const redis = createRedis();
    await createServer(redis, 'development').close({
      startsInMinutes: 0,
      ...TEXTS,
    });
    await expect(createServer(redis).isClosed()).resolves.toBe(false);
  });
});
