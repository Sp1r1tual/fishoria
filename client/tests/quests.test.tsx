import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { LAKES } from '@/common/configs/game';
import type { IPlayerProfile, IPlayerQuest } from '@/common/types';
import { Quests } from '@/components/Quests/Quests';
import { getLakeFish } from '@/common/utils/lake.util';
import { QuestService } from '@/services/quest.service';

import uk from '../public/locales/uk/translation.json';
import { button, find, must, renderApp, settle, setUpPage } from './helpers';

vi.mock('@/services/quest.service', () => ({
  QuestService: { getQuests: vi.fn(), claimReward: vi.fn() },
}));
vi.mock(import('@/hooks/audio/useSoundEffect'), async (original) => ({
  ...(await original()),
  useClickSound: () => () => {},
}));

setUpPage();

const createQuest = (
  id: string,
  progress: number[],
  target: number,
  isClaimed = false,
) =>
  ({
    id,
    questId: id,
    isCompleted: progress.every((value) => value >= target),
    isClaimed,
    progress: Object.fromEntries(progress.map((value, i) => [`c${i}`, value])),
    quest: {
      id,
      title: `Title ${id}`,
      description: '',
      imageUrl: null,
      order: Number(id),
      xpReward: 50,
      moneyReward: 200,
      conditions: progress.map((_, i) => ({
        id: `c${i}`,
        type: 'x',
        value: '',
        label: `Label ${i}`,
        target,
      })),
    },
  }) as IPlayerQuest;

const show = async (quests: IPlayerQuest[]) => {
  vi.mocked(QuestService.getQuests).mockResolvedValue(quests);
  renderApp(<Quests />);
  await settle();
  return () =>
    [...document.querySelectorAll('h3')].map((title) => title.textContent);
};

describe('the board of quests', () => {
  it('puts a finished quest first and the paid ones last', async () => {
    const getTitles = await show([
      createQuest('1', [10], 10, true),
      createQuest('2', [4], 10),
      createQuest('3', [10], 10),
    ]);
    expect(getTitles()).toEqual(['Title 3', 'Title 2', 'Title 1']);
  });

  it('puts the quests of the lakes as the lakes open', async () => {
    const createLakeQuest = (id: string, lakeId: string) => {
      const quest = createQuest(id, [0], 1);
      quest.quest.conditions[0].lakeId = lakeId;
      return quest;
    };
    const getTitles = await show([
      createLakeQuest('2', LAKES[2].id),
      createLakeQuest('3', LAKES[0].id),
      createQuest('9', [0], 10),
    ]);
    expect(getTitles()).toEqual(['Title 9', 'Title 3', 'Title 2']);
  });

  it('lists the fish of a lake as the guide does', async () => {
    const fish = getLakeFish(LAKES[0]).map(({ species }) => species.id);
    const quest = createQuest('1', [0, 0, 0], 1);
    quest.quest.conditions.forEach((condition, i) => {
      condition.lakeId = LAKES[0].id;
      condition.value = fish[2 - i];
    });
    await show([quest]);
    act(() => must<HTMLElement>(find('[aria-expanded]')).click());

    const items = [...document.querySelectorAll('li li')];
    expect(items.map((item) => item.textContent)).toEqual([
      'Label 2',
      'Label 1',
      'Label 0',
    ]);
  });

  it('stamps only a finished quest, and pays for it', async () => {
    const finished = createQuest('3', [10], 10);
    vi.mocked(QuestService.claimReward).mockResolvedValue({
      playerQuests: [{ ...finished, isClaimed: true }],
    } as IPlayerProfile);
    await show([createQuest('2', [4], 10), finished]);
    const stamps = () =>
      [...document.querySelectorAll('span')].filter(
        ({ textContent }) => textContent === uk.quests.completed,
      );
    expect(stamps()).toHaveLength(1);

    act(() => button(uk.quests.claim).click());
    await settle();
    expect(QuestService.claimReward).toHaveBeenCalledWith('3');
    expect(stamps()).toHaveLength(0);
  });

  it('says so when nothing is left', async () => {
    await show([createQuest('1', [10], 10, true)]);
    expect(document.body.textContent).toContain(uk.quests.allDone);
  });

  it('ticks off what is done in a list, and begins with the rest', async () => {
    await show([createQuest('1', [1, 0, 1], 1)]);
    const toggle = must(document.querySelector('[aria-expanded]'));
    act(() => (toggle as HTMLElement).click());
    expect(toggle.getAttribute('aria-expanded')).toBe('true');

    const items = [...document.querySelectorAll('li li')];
    expect(items.map((item) => item.textContent)).toEqual([
      'Label 1',
      '✓Label 0',
      '✓Label 2',
    ]);

    act(() => (toggle as HTMLElement).click());
    expect(document.querySelectorAll('li li')).toHaveLength(0);
  });
});
