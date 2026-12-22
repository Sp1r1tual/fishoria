import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';

import { RedisService } from '../common/redis/redis.service';
import { QuestEntity, IQuestCondition } from './entities/quest.entity';
import { PlayerQuestResponseDto } from './dto/quest-response.dto';
import { PlayerProfileResponseDto } from '../player/dto/profile-response.dto';
import { mapPlayerProfile } from '../player/mappers/player.mapper';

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
      // A quest added after the cache was filled must not show up untitled.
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

      const rawConditions =
        (q?.conditions as unknown as IQuestCondition[]) || [];
      const conditions = rawConditions
        .map((c) => {
          if (!c) return null;
          const labelObj =
            c.label && typeof c.label === 'object'
              ? (c.label as Record<string, string>)
              : null;

          const label = labelObj
            ? labelObj[language] || labelObj['en'] || ''
            : (c.label as string) || '';

          return {
            id: c.id,
            type: c.type,
            value: c.value,
            target: c.target,
            label,
            lakeId: c.lakeId,
          };
        })
        .filter((c): c is NonNullable<typeof c> => c !== null);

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

    const playerQuest =
      await this.questEntity.findPlayerQuestWithDef(playerQuestId);

    if (!playerQuest || playerQuest.profileId !== profile.id) {
      throw new BadRequestException('Quest not found for this player');
    }

    if (!playerQuest.isCompleted) {
      throw new BadRequestException('Quest is not completed yet');
    }

    if (playerQuest.isClaimed) {
      throw new BadRequestException('Reward already claimed');
    }

    const updatedProfile = await this.questEntity.executeClaimRewardTx(
      playerQuestId,
      profile.id,
    );

    return mapPlayerProfile(
      updatedProfile,
    ) as unknown as PlayerProfileResponseDto;
  }
}
