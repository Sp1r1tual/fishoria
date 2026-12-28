import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { RedisService } from '../common/redis/redis.service';
import type { CloseGameDto } from './dto/close-game.dto';

const MINUTE_MS = 60_000;
/** Every request asks: Redis hears only the first one in this time. */
const FRESH_MS = 5000;

export interface IClosure {
  startsAt: number;
  /** Only what the players are told: a moderator opens the game by hand. */
  endsAt: number | null;
  messageUk: string;
  messageEn: string;
}

export interface IClosureStatus extends IClosure {
  isClosed: boolean;
  /** The clock of the player may be wrong. */
  closesInMs: number;
}

/** Technical works. Kept in Redis: the database may be what is worked on. */
@Injectable()
export class ClosureService {
  /** The servers of different environments may share one Redis. */
  private readonly key: string;
  private closure: IClosure | null = null;
  private freshUntil = 0;
  private loading: Promise<void> | null = null;

  constructor(
    private readonly redis: RedisService,
    configService: ConfigService,
  ) {
    this.key = `game:closure:${configService.get<string>('NODE_ENV')}`;
  }

  async getStatus(): Promise<IClosureStatus | null> {
    if (Date.now() >= this.freshUntil) {
      this.loading ??= this.load().finally(() => (this.loading = null));
      await this.loading;
    }
    if (!this.closure) return null;

    const closesInMs = Math.max(0, this.closure.startsAt - Date.now());
    return { ...this.closure, closesInMs, isClosed: closesInMs === 0 };
  }

  async isClosed(): Promise<boolean> {
    return !!(await this.getStatus())?.isClosed;
  }

  /** On a closed game it only changes what the players are told. */
  async close(dto: CloseGameDto): Promise<IClosureStatus | null> {
    const current = await this.getStatus();
    const now = Date.now();
    const isKept = current?.isClosed || dto.startsInMinutes === undefined;
    const startsAt =
      current && isKept
        ? current.startsAt
        : now + (dto.startsInMinutes ?? 0) * MINUTE_MS;

    const endsAt =
      dto.lastsMinutes === undefined
        ? (current?.endsAt ?? 0)
        : Math.max(startsAt, now) + dto.lastsMinutes * MINUTE_MS;

    const closure: IClosure = {
      startsAt,
      endsAt: dto.lastsMinutes === 0 || endsAt <= startsAt ? null : endsAt,
      messageUk: dto.messageUk,
      messageEn: dto.messageEn,
    };
    await this.save(() => this.redis.set(this.key, closure), closure);
    return this.getStatus();
  }

  async open(): Promise<void> {
    await this.save(() => this.redis.del(this.key), null);
  }

  /** Without Redis everything stays as this server last knew it. */
  private async load(): Promise<void> {
    this.closure = await this.redis.attempt<IClosure | null>(
      () => this.redis.get<IClosure>(this.key),
      () => this.closure,
    );
    this.freshUntil = Date.now() + FRESH_MS;
  }

  /** Must not fail in silence: the other servers would not know. */
  private async save(
    write: () => Promise<unknown>,
    closure: IClosure | null,
  ): Promise<void> {
    try {
      await write();
    } catch {
      throw new ServiceUnavailableException('admin.errors.closureNotSaved');
    }
    this.closure = closure;
    this.freshUntil = Date.now() + FRESH_MS;
  }
}
