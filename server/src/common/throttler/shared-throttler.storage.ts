import { ThrottlerStorageService } from '@nestjs/throttler';

import type { RedisService } from '../redis/redis.service';

/** Sign-in, letters and the like. The rest is not worth a trip to Redis. */
const STRICT_LIMIT = 10;

/**
 * The host runs several copies of the server, and each counts only its own
 * requests. The strict limits are counted in Redis, together for all; without
 * it every copy counts for itself again.
 */
export class SharedThrottlerStorage extends ThrottlerStorageService {
  constructor(private readonly redis: RedisService) {
    super();
  }

  async increment(
    ...args: Parameters<ThrottlerStorageService['increment']>
  ): ReturnType<ThrottlerStorageService['increment']> {
    const [key, ttl, limit] = args;
    if (limit > STRICT_LIMIT) return super.increment(...args);

    return this.redis.attempt(
      async () => {
        const redisKey = `throttle:${key}`;
        const [totalHits, , leftMs] = await this.redis
          .multi()
          .incr(redisKey)
          .pexpire(redisKey, ttl, 'NX')
          .pttl(redisKey)
          .exec<[number, number, number]>();
        const isBlocked = totalHits > limit;
        const timeToExpire = Math.max(1, Math.ceil(leftMs / 1000));
        return {
          totalHits,
          timeToExpire,
          isBlocked,
          timeToBlockExpire: isBlocked ? timeToExpire : 0,
        };
      },
      () => super.increment(...args),
    );
  }
}
