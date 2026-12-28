import { act } from 'react';
import i18n from 'i18next';
import { describe, expect, it, vi } from 'vitest';

import { Guide } from '@/components/Guide/Guide';
import {
  FIGHT_STYLES,
  FISH_SPECIES,
  LAKES,
  LURE_FOLLOW,
} from '@/common/configs/game';

import uk from '../public/locales/uk/translation.json';
import { button, find, renderApp, setUpPage } from './helpers';

vi.mock(import('@/hooks/audio/useSoundEffect'), async (original) => ({
  ...(await original()),
  useClickSound: () => () => {},
}));

const press = (text: string) => act(() => button(text).click());

const getPage = (speciesId: string) => {
  press(i18n.t(`fish.${speciesId}.name`));
  return find('article').textContent;
};

const getName = () => find('h3').textContent;

describe('the fish guide', () => {
  setUpPage();

  it.each(['uk', 'en'])('names every retrieve and speed (%s)', async (lng) => {
    await i18n.changeLanguage(lng);
    for (const rhythm of Object.keys(LURE_FOLLOW.rhythms)) {
      expect(i18n.exists(`guide.rhythms.${rhythm}`, { lng })).toBe(true);
    }
    for (const speed of ['slow', 'normal', 'fast']) {
      expect(i18n.exists(`guide.speeds.${speed}`, { lng })).toBe(true);
    }
  });

  it.each(['uk', 'en'])('names every manner of a fight (%s)', async (lng) => {
    await i18n.changeLanguage(lng);
    for (const style of Object.keys(FIGHT_STYLES)) {
      expect(i18n.exists(`guide.fights.${style}`, { lng })).toBe(true);
    }
  });

  it('tells how the fish fights', () => {
    renderApp(<Guide />);
    expect(getPage('zander')).toContain('біля берега вибухає');
    expect(getPage('bream')).toContain('швидко здається');
  });

  it('tells how to lead a lure for predators only', () => {
    renderApp(<Guide />);
    expect(getPage('pike')).toContain('стоп-енд-гоу');
    expect(getPage('pike')).toContain('інколи твічинг');
    expect(getPage('catfish')).toContain('волочіння');
    expect(FISH_SPECIES.carp.retrieves).toBeUndefined();
    expect(getPage('carp')).not.toContain(i18n.t('guide.retrieve'));
  });

  it('shows only the fish of the chosen lake', () => {
    const [lake] = LAKES;
    renderApp(<Guide />);
    press(i18n.t(`lakes.${lake.id}.name`));
    const names = [
      ...document.querySelectorAll(
        '[data-page]:not([aria-hidden]) [aria-pressed] span',
      ),
    ].map(({ textContent }) => textContent);
    for (const { speciesId } of lake.fishSpawns.species ?? []) {
      expect(names).toContain(i18n.t(`fish.${speciesId}.name`));
    }
    expect(names).not.toContain(i18n.t('fish.beluga.name'));
  });

  it('turns the pages in a circle', () => {
    const names = Object.keys(FISH_SPECIES).map((id) =>
      i18n.t(`fish.${id}.name`),
    );
    renderApp(<Guide />);
    expect(getName()).toBe(names[0]);
    press(uk.guide.next);
    expect(getName()).toBe(names[1]);
    press(uk.guide.previous);
    press(uk.guide.previous);
    expect(getName()).toBe(names.at(-1));
  });

  it("shows the player's best catch over all the lakes", () => {
    const createStats = (weight: number) => ({ records: { pike: weight } });
    renderApp(<Guide />, {
      player: { lakeStats: [createStats(2), createStats(4.5)] } as never,
    });
    expect(getPage('pike')).toContain('4.50');
    expect(getPage('perch')).toContain(uk.statistics.notCaught);
  });
});
