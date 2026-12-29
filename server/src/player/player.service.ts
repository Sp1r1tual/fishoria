import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';

import { RedisService } from '../common/redis/redis.service';
import { PlayerEntity } from './entities/player.entity';
import { PlayerProfileResponseDto } from './dto/profile-response.dto';

import {
  STARTER_MONEY,
  STARTER_LEVEL,
  STARTER_XP,
  STARTER_GEAR_ITEMS,
  STARTER_CONSUMABLES,
  PRESET_AVATARS,
} from '../common/configs/starter-kit';

import { EQUIPPED_FIELDS } from './constants/player.constants';
import { mapPlayerProfile } from './mappers/player.mapper';
import { UpdateProfileDto } from './dto/update-profile.dto';
import {
  DAILY_REWARDS,
  DailyReward,
} from '../common/configs/daily-rewards.config';
import { getDaysDifference } from '../common/utils/date.util';
import { normalizeLanguage } from '../common/utils/language.util';

const QUEST_COUNT_CACHE_KEY = 'cache:quest_count';
const QUEST_COUNT_TTL = 300;

@Injectable()
export class PlayerService {
  constructor(
    private readonly playerEntity: PlayerEntity,
    private readonly redis: RedisService,
    private readonly configService: ConfigService,
  ) {}

  async getProfile(
    userId: string,
    language?: string,
  ): Promise<PlayerProfileResponseDto> {
    const user = await this.playerEntity.findUser(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const lang = normalizeLanguage(language, user.language);

    const known =
      (await this.playerEntity.findProfile(userId)) ??
      (await this.createProfile(userId));
    if (!known) throw new NotFoundException('Player profile not found');

    const granted = await this.playerEntity.applyDailyRewardIfDue(
      known.id,
      (state) => this.getDueDailyReward(state, new Date()),
    );
    const profile = granted?.profile ?? known;
    await this.syncQuests(profile.id, profile.playerQuests.length);

    return {
      ...mapPlayerProfile(profile, lang),
      ...(granted && { dailyReward: granted.reward }),
    } as unknown as PlayerProfileResponseDto;
  }

  private async createProfile(userId: string) {
    try {
      const { id, gearItems } = await this.playerEntity.createProfile({
        user: { connect: { id: userId } },
        money: STARTER_MONEY,
        level: STARTER_LEVEL,
        xp: STARTER_XP,
        gearItems: { create: STARTER_GEAR_ITEMS.map((item) => ({ ...item })) },
        consumables: {
          create: STARTER_CONSUMABLES.map((item) => ({ ...item })),
        },
      });

      return await this.playerEntity.updateProfile(
        id,
        Object.fromEntries(
          Object.entries(EQUIPPED_FIELDS).map(([itemType, field]) => [
            field,
            gearItems.find((item) => item.itemType === itemType)?.uid,
          ]),
        ),
      );
    } catch (e: unknown) {
      // A request sent at the same time has already created it.
      if ((e as { code?: string })?.code === 'P2002') {
        return this.playerEntity.findProfile(userId);
      }
      throw e;
    }
  }

  private getDueDailyReward(
    state: { lastLoginAt: Date | null; consecutiveDays: number },
    now: Date,
  ): { consecutiveDays: number; reward: DailyReward } | null {
    let consecutiveDays = state.consecutiveDays || 0;

    if (!state.lastLoginAt) {
      consecutiveDays = 1;
    } else {
      const diffDays = getDaysDifference(now, state.lastLoginAt);

      if (diffDays === 1) {
        consecutiveDays += 1;
        if (consecutiveDays > 7) consecutiveDays = 1;
      } else if (diffDays > 1) {
        consecutiveDays = 1;
      } else {
        return null;
      }
    }

    const reward =
      DAILY_REWARDS.find((r) => r.day === consecutiveDays) || DAILY_REWARDS[0];

    return { consecutiveDays, reward };
  }

  /**
   * Other players load this URL, so it must not point anywhere the user
   * likes (that would leak their IPs). Allowed: a built-in avatar, the
   * user's own upload in our storage, or the value they already have.
   */
  private isAllowedAvatar(
    userId: string,
    avatar: string,
    currentAvatar: string | null,
  ): boolean {
    if (avatar === currentAvatar) return true;
    if (PRESET_AVATARS.includes(avatar)) return true;

    const supabaseUrl = this.configService.get<string>('SUPABASE_URL');
    if (!supabaseUrl) return false;

    const ownUploadPrefix = `${supabaseUrl.replace(/\/+$/, '')}/storage/v1/object/public/avatars/${userId}.`;
    return avatar.startsWith(ownUploadPrefix) && !avatar.includes('..');
  }

  async getPublicProfile(userId: string) {
    const profile = await this.playerEntity.findPublicProfile(userId);
    if (!profile) {
      throw new NotFoundException('Player profile not found');
    }
    return profile;
  }

  private async syncQuests(profileId: string, currentCount: number) {
    let total = await this.redis.getCached<number>(QUEST_COUNT_CACHE_KEY);
    if (total === null) {
      total = await this.playerEntity.countQuests();
      await this.redis.setCached(QUEST_COUNT_CACHE_KEY, total, QUEST_COUNT_TTL);
    }

    if (currentCount >= total) return;

    const allQuests = await this.playerEntity.findQuests();
    const playerQuests = await this.playerEntity.findPlayerQuests(profileId);

    const existingQuestIds = new Set(playerQuests.map((pq) => pq.questId));

    const newQuestsToAssign = allQuests.filter(
      (q) => !existingQuestIds.has(q.id),
    );

    if (newQuestsToAssign.length > 0) {
      await this.playerEntity.createPlayerQuests(
        newQuestsToAssign.map((q) => ({
          profileId,
          questId: q.id,
        })),
      );
    }
  }

  async addMoney(moderatorId: string, targetUserId: string, amount: number) {
    await this.playerEntity.incrementMoney(targetUserId, amount);

    // The moderator gets back their own profile, never the target's full one.
    if (targetUserId === moderatorId) {
      return this.getProfile(moderatorId);
    }
    return this.getPublicProfile(targetUserId);
  }

  async updateLanguage(userId: string, language: string) {
    await this.playerEntity.updateLanguage(userId, language);
    return { success: true, language };
  }

  async resetProfile(userId: string) {
    await this.playerEntity.deleteProfile(userId).catch(() => null);

    return this.getProfile(userId);
  }

  async updateProfile(
    userId: string,
    dto: UpdateProfileDto,
  ): Promise<PlayerProfileResponseDto> {
    const data: Prisma.UserUpdateInput = {};

    if (dto.username) data.username = dto.username;
    if (dto.avatar) {
      const user = await this.playerEntity.findUser(userId);
      if (!user) throw new NotFoundException('User not found');

      if (!this.isAllowedAvatar(userId, dto.avatar, user.avatar)) {
        throw new BadRequestException('profile.avatarErrors.invalid');
      }
      data.avatar = dto.avatar;
    }

    await this.playerEntity.updateUser(userId, data);

    return this.getProfile(userId);
  }
}
