import i18n from 'i18next';
import { describe, expect, it } from 'vitest';

import { Guide } from '@/components/Guide/Guide';
import { FIGHT_STYLES, FISH_SPECIES, LURE_FOLLOW } from '@/common/configs/game';

import { must, renderApp, setUpPage } from './helpers';

const getCard = (speciesId: string) => {
  const name = i18n.t(`fish.${speciesId}.name`);
  const cards = [...document.querySelectorAll('article')];
  return must(
    cards.find((card) => card.querySelector('h3')?.textContent === name),
  ).textContent;
};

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
    expect(getCard('zander')).toContain('біля берега вибухає');
    expect(getCard('bream')).toContain('швидко здається');
  });

  it('tells how to lead a lure for predators only', () => {
    renderApp(<Guide />);
    expect(getCard('pike')).toContain('стоп-енд-гоу');
    expect(getCard('pike')).toContain('інколи твічинг');
    expect(getCard('catfish')).toContain('волочіння');
    expect(FISH_SPECIES.carp.retrieves).toBeUndefined();
    expect(getCard('carp')).not.toContain(i18n.t('guide.retrieve'));
  });
});
