import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Redis } from '@upstash/redis';

/** By default a dead Redis would hold every event for over four seconds. */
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
}
