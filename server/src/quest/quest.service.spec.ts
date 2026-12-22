import { RedisService } from '../common/redis/redis.service';
import { QuestEntity } from './entities/quest.entity';
import { QuestService } from './quest.service';

const definition = (id: string, title: string) => ({
  id,
  translations: [{ title, description: '' }],
  conditions: [],
});

describe('QuestService.getPlayerQuests', () => {
  const setup = (cached: unknown, playerQuestIds: string[]) => {
    const entity = {
      findPlayerQuestsOnly: jest.fn().mockResolvedValue({
        playerQuests: playerQuestIds.map((questId) => ({ questId })),
      }),
      findAllQuestsWithTranslations: jest
        .fn()
        .mockResolvedValue([
          definition('q1', 'From DB'),
          definition('q2', 'New'),
        ]),
    };
    const redis = {
      getCached: jest.fn().mockResolvedValue(cached),
      setCached: jest.fn().mockResolvedValue(undefined),
    };
    const service = new QuestService(
      entity as unknown as QuestEntity,
      redis as unknown as RedisService,
    );
    return { service, entity, redis };
  };

  const titles = (quests: unknown[]) =>
    quests.map((q) => (q as { quest: { title: string } }).quest.title);

  it('uses cached definitions without touching the database', async () => {
    const { service, entity } = setup([definition('q1', 'From cache')], ['q1']);
    expect(titles(await service.getPlayerQuests('user', 'en'))).toEqual([
      'From cache',
    ]);
    expect(entity.findAllQuestsWithTranslations).not.toHaveBeenCalled();
  });

  it('reloads when the cache does not know one of the quests', async () => {
    const { service, redis } = setup(
      [definition('q1', 'From cache')],
      ['q1', 'q2'],
    );
    expect(titles(await service.getPlayerQuests('user', 'en'))).toEqual([
      'From DB',
      'New',
    ]);
    expect(redis.setCached).toHaveBeenCalledTimes(1);
  });
});
