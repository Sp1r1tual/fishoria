import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { RedisService } from '../common/redis/redis.service';
import { SupabaseStorageService } from '../common/supabase/supabase-storage.service';
import { MailService } from '../mail/mail.service';
import { MaintenanceEntity } from './entities/maintenance.entity';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/**
 * `cleanup_database()` runs in the database every day at this hour (UTC) and
 * deletes the accounts that are not activated and older than a day.
 */
const CLEANUP_HOUR_UTC = 3;

/** The host stops a run that takes too long, and Gmail limits a day. */
const RUN_BUDGET_MS = 40_000;
const MAX_REMINDERS = 50;
const REMINDER_TTL_SEC = (2 * DAY) / 1000;

/**
 * `<user id>.webp`, or `<user id>_<time>.webp` as it was at first. Anything
 * else in the bucket is not ours to delete.
 */
const AVATAR_FILE =
  /^([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})(_\d+)?\.\w+$/i;

export const getNextCleanup = (now: Date): Date => {
  const cleanup = new Date(now);
  cleanup.setUTCHours(CLEANUP_HOUR_UTC, 0, 0, 0);
  if (cleanup <= now) cleanup.setUTCDate(cleanup.getUTCDate() + 1);
  return cleanup;
};

@Injectable()
export class MaintenanceService {
  private readonly logger = new Logger(MaintenanceService.name);

  constructor(
    private readonly maintenanceEntity: MaintenanceEntity,
    private readonly mailService: MailService,
    private readonly storage: SupabaseStorageService,
    private readonly redis: RedisService,
    private readonly configService: ConfigService,
  ) {}

  /** Writes to those whose account goes with the next cleanup. */
  async sendActivationReminders() {
    const startedAt = Date.now();
    const cleanup = getNextCleanup(new Date(startedAt));
    const users = await this.maintenanceEntity.findNotActivated(
      new Date(cleanup.getTime() - DAY),
      MAX_REMINDERS,
    );
    let sent = 0;

    for (const user of users) {
      if (Date.now() - startedAt > RUN_BUDGET_MS) break;

      // The host may call twice a day by mistake.
      const isFirst = await this.redis.set(`mail:activation:${user.id}`, '1', {
        nx: true,
        ex: REMINDER_TTL_SEC,
      });
      if (!isFirst) continue;

      const hasLeft = await this.mailService.sendActivationReminder(
        user,
        `${this.configService.get('API_URL')}/auth/activate/${user.activationLink}`,
        cleanup.getTime() - Date.now(),
      );
      if (hasLeft) sent++;
    }

    this.logger.log(`Activation reminders: ${sent} of ${users.length} sent`);
    return { sent };
  }

  /**
   * Deletes the pictures of deleted accounts. A picture that is only not in
   * use stays: the game offers the player to put it on again. One with an old
   * name cannot be put on any more, so it goes as soon as it is not in use.
   */
  async removeOldAvatars() {
    const files = (await this.storage.listAvatars()).flatMap((name) => {
      const [, userId, oldSuffix] = AVATAR_FILE.exec(name) ?? [];
      return userId ? [{ name, userId, hasOldName: !!oldSuffix }] : [];
    });
    if (files.length === 0) return { removed: 0 };

    const avatars = await this.maintenanceEntity.findAvatars(
      files.map(({ userId }) => userId),
    );
    // Not one owner: more likely the storage and the database are of
    // different projects than all the players are gone.
    if (avatars.size === 0) {
      this.logger.warn('No avatar has an owner: nothing is deleted');
      return { removed: 0 };
    }

    const old = files.filter(({ name, userId, hasOldName }) => {
      if (!avatars.has(userId)) return true;
      return hasOldName && !avatars.get(userId)?.includes(name);
    });
    const removed =
      old.length > 0
        ? await this.storage.removeAvatars(old.map(({ name }) => name))
        : 0;

    this.logger.log(`Old avatars: ${removed} removed`);
    return { removed };
  }
}
