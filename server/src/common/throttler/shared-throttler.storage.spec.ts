import { SharedThrottlerStorage } from './shared-throttler.storage';

type Deps = ConstructorParameters<typeof SharedThrottlerStorage>;

describe('SharedThrottlerStorage', () => {
  const createRedis = () => {
    const hits = new Map<string, number>();
    const redis = {
      isDown: false,
      attempt: (action: () => unknown, otherwise: () => unknown) =>
        redis.isDown ? otherwise() : action(),
      multi: jest.fn(() => {
        let key = '';
        const chain = {
          incr: (name: string) => {
            key = name;
            return chain;
          },
          pexpire: () => chain,
          pttl: () => chain,
          exec: () => {
            hits.set(key, (hits.get(key) ?? 0) + 1);
            return Promise.resolve([hits.get(key), 1, 30_000]);
          },
        };
        return chain;
      }),
    };
    return redis;
  };
  const createCopy = (redis: ReturnType<typeof createRedis>) => {
    const storage = new SharedThrottlerStorage(redis as unknown as Deps[0]);
    return (limit: number) =>
      storage.increment('key', 60_000, limit, 60_000, 'default');
  };

  it('counts a strict limit together for all copies of the server', async () => {
    const redis = createRedis();
    const [first, second] = [createCopy(redis), createCopy(redis)];
    await first(3);
    await second(3);
    await expect(first(3)).resolves.toMatchObject({ isBlocked: false });
    await expect(second(3)).resolves.toMatchObject({
      isBlocked: true,
      timeToBlockExpire: 30,
    });
  });

  it('does not go to Redis for the usual limit', async () => {
    const redis = createRedis();
    await expect(createCopy(redis)(100)).resolves.toMatchObject({
      totalHits: 1,
    });
    expect(redis.multi).not.toHaveBeenCalled();
  });

  it('still limits when Redis is down', async () => {
    const redis = createRedis();
    redis.isDown = true;
    const hit = createCopy(redis);
    for (let i = 0; i < 3; i++) await hit(3);
    await expect(hit(3)).resolves.toMatchObject({ isBlocked: true });
  });
});
