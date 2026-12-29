import { Injectable, NotFoundException } from '@nestjs/common';

import { RedisService } from '../common/redis/redis.service';
import { QuestEntity, IQuestCondition } from './entities/quest.entity';
import { PlayerQuestResponseDto } from './dto/quest-response.dto';
import { PlayerProfileResponseDto } from '../player/dto/profile-response.dto';
import { mapPlayerProfile } from '../player/mappers/player.mapper';
import { getConditionLabel } from './utils/condition-label.util';

const QUEST_DEFS_CACHE_TTL = 600;

type QuestDefinition = Record<string, unknown>;

@Injectable()
export class QuestService {
  constructor(
    private readonly questEntity: QuestEntity,
    private readonly redis: RedisService,
  ) {}

  private async getQuestDefinitions(
    language: string,
    requiredIds: string[],
  ): Promise<Map<string, QuestDefinition>> {
    const cacheKey = `cache:quest_defs:${language}`;
    const byId = (quests: QuestDefinition[]) =>
      new Map(quests.map((q) => [q.id as string, q]));

    const cached = await this.redis.getCached<QuestDefinition[]>(cacheKey);
    if (Array.isArray(cached)) {
      const definitions = byId(cached);
      if (requiredIds.every((id) => definitions.has(id))) return definitions;
    }

    const quests =
      await this.questEntity.findAllQuestsWithTranslations(language);
    await this.redis.setCached(cacheKey, quests, QUEST_DEFS_CACHE_TTL);

    return byId(quests);
  }

  async getPlayerQuests(
    userId: string,
    language: string = 'en',
  ): Promise<PlayerQuestResponseDto[]> {
    const profileData = await this.questEntity.findPlayerQuestsOnly(userId);
    if (!profileData) throw new NotFoundException('Profile not found');

    const questMap = await this.getQuestDefinitions(
      language,
      profileData.playerQuests.map((pq) => pq.questId),
    );

    return profileData.playerQuests.map((pq) => {
      const q = questMap.get(pq.questId);
      const translations =
        (q?.translations as { title: string; description: string }[]) || [];
      const translation = translations[0];

      const title = translation?.title || '';
      const description = translation?.description || '';

      const conditions = ((q?.conditions as IQuestCondition[]) || [])
        .filter(Boolean)
        .map(({ id, type, value, target, label, lakeId }) => ({
          id,
          type,
          value,
          target,
          label: getConditionLabel(label, language),
          lakeId,
        }));

      return {
        ...pq,
        quest: {
          ...(q || {}),
          title,
          description,
          conditions,
        },
      } as unknown as PlayerQuestResponseDto;
    });
  }

  async claimReward(
    userId: string,
    playerQuestId: string,
  ): Promise<PlayerProfileResponseDto> {
    const profile = await this.questEntity.findProfile(userId);
    if (!profile) throw new NotFoundException('Profile not found');

    const updatedProfile = await this.questEntity.executeClaimRewardTx(
      playerQuestId,
      profile.id,
    );

    return mapPlayerProfile(
      updatedProfile,
    ) as unknown as PlayerProfileResponseDto;
  }
}
