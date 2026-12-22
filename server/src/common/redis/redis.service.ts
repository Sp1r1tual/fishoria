import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Redis } from '@upstash/redis';

@Injectable()
export class RedisService extends Redis implements OnModuleInit {
  private readonly logger = new Logger(RedisService.name);

  constructor(private readonly configService: ConfigService) {
    super({
      url: configService.get<string>('UPSTASH_REDIS_REST_URL'),
      token: configService.get<string>('UPSTASH_REDIS_REST_TOKEN'),
    });
  }

  async onModuleInit() {
    await this.ping();
  }

  /**
   * Reads a cached value. The Upstash client already parses stored JSON, so
   * the value normally arrives as an object, not as a string. A failed read
   * counts as a miss: a cache must not take the endpoint down with it.
   */
  async getCached<T>(key: string): Promise<T | null> {
    try {
      const value = await this.get<T | string>(key);
      if (value === null || value === undefined) return null;

      return typeof value === 'string'
        ? (JSON.parse(value) as T)
        : (value as T);
    } catch (error) {
      this.logger.warn(`Cache read failed for ${key}: ${String(error)}`);
      return null;
    }
  }

  /** Stores a value for `getCached`. A failed write is only logged. */
  async setCached(
    key: string,
    value: unknown,
    ttlSeconds: number,
  ): Promise<void> {
    try {
      await this.set(key, JSON.stringify(value), { ex: ttlSeconds });
    } catch (error) {
      this.logger.warn(`Cache write failed for ${key}: ${String(error)}`);
    }
  }
}
