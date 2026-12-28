import { Injectable, Logger } from '@nestjs/common';
import type { UserBan } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { getBanKeyTtl } from '../utils/ban.util';

const getKey = (userId: string) => `ban:${userId}`;

/** The bans live in the database; Redis only answers sooner. */
@Injectable()
export class BanService {
  private readonly logger = new Logger(BanService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async findActive(userId: string): Promise<UserBan | null> {
    return this.prisma.userBan.findFirst({
      where: {
        userId,
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
    });
  }

  async getReason(userId: string): Promise<string | null> {
    return this.redis.attempt<string | null>(
      async () => {
        const reason = await this.redis.get(getKey(userId));
        // Upstash turns a reason like "123" into a number.
        return reason === null || reason === undefined ? null : String(reason);
      },
      async () => (await this.findActive(userId))?.reason ?? null,
    );
  }

  async remember({ userId, reason, expiresAt }: UserBan): Promise<void> {
    // Tried even right after a failure: without the key a player who is still
    // signed in goes on until the access token runs out.
    try {
      await this.redis.set(getKey(userId), reason, {
        ex: getBanKeyTtl(expiresAt),
      });
    } catch (error) {
      this.logger.warn(`The ban of ${userId} is only in the database`, error);
    }
  }

  /** Throws without Redis: a key left there would keep the player out. */
  async forget(userId: string): Promise<void> {
    await this.redis.del(getKey(userId));
  }
}
