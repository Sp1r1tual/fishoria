import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Redis } from '@upstash/redis';

/** By default a dead Redis would hold every request for over four seconds. */
const TIMEOUT_MS = 1500;
const RETRY = { retries: 1, backoff: () => 100 };
/** After a failure nobody waits for it again for a while. */
const PAUSE_MS = 15_000;

@Injectable()
export class RedisService extends Redis implements OnModuleInit {
  private readonly logger = new Logger(RedisService.name);
  private pausedUntil = 0;

  constructor(configService: ConfigService) {
    super({
      url: configService.get<string>('UPSTASH_REDIS_REST_URL'),
      token: configService.get<string>('UPSTASH_REDIS_REST_TOKEN'),
      retry: RETRY,
      signal: () => AbortSignal.timeout(TIMEOUT_MS),
    });
  }

  async onModuleInit() {
    await this.attempt(
      () => this.ping(),
      () => null,
    );
  }

  /** The game goes on without Redis: `otherwise` says how. */
  async attempt<T>(
    action: () => Promise<T>,
    otherwise: () => T | Promise<T>,
  ): Promise<T> {
    if (Date.now() < this.pausedUntil) return otherwise();
    try {
      return await action();
    } catch (error) {
      this.pausedUntil = Date.now() + PAUSE_MS;
      this.logger.warn(`Redis does not answer: ${String(error)}`);
      return otherwise();
    }
  }

  /**
   * Reads a cached value. The Upstash client already parses stored JSON, so
   * the value normally arrives as an object, not as a string. A failed read
   * counts as a miss: a cache must not take the endpoint down with it.
   */
  async getCached<T>(key: string): Promise<T | null> {
    const value = await this.attempt<T | string | null>(
      () => this.get<T | string>(key),
      () => null,
    );
    if (value === null || value === undefined) return null;
    if (typeof value !== 'string') return value;

    try {
      return JSON.parse(value) as T;
    } catch {
      this.logger.warn(`Broken value in the cache: ${key}`);
      return null;
    }
  }

  async setCached(
    key: string,
    value: unknown,
    ttlSeconds: number,
  ): Promise<void> {
    await this.attempt<unknown>(
      () => this.set(key, JSON.stringify(value), { ex: ttlSeconds }),
      () => null,
    );
  }
}
