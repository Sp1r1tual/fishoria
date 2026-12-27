import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { GamePhaseType, IPlayerProfile } from '@/common/types';
import { hasCaughtFish } from '@/common/utils/lake-stats.util';
import { RudkoCoach } from '@/components/Rudko/RudkoCoach';
import { GameEvents } from '@/game/engine/GameEvents';

import uk from '../public/locales/uk/translation.json';
import { renderApp, setUpPage } from './helpers';

vi.mock('@/i18n', async () => ({ default: (await import('i18next')).default }));

setUpPage();

const newcomer: Partial<IPlayerProfile> = {
  level: 1,
  gearItems: [],
  consumables: [],
  fishCatches: [],
  lakeStats: [],
};
const caught = (speciesId: string) =>
  [{ speciesId }] as IPlayerProfile['fishCatches'];

const enter = (phase: GamePhaseType) =>
  act(() => GameEvents.emit('phase', phase));
const says = () => document.querySelector('[role="status"]')?.textContent;

describe('Rudko', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['performance', 'setTimeout'] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('leads through the first catch', () => {
    renderApp(<RudkoCoach />, { player: newcomer });
    expect(says()).toBe(uk.rudko.cast);
    enter('waiting');
    expect(says()).toBe(uk.rudko.wait);
    enter('bite');
    expect(says()).toBe(uk.rudko.bite);
    enter('reeling');
    expect(says()).toBe(uk.rudko.hold);
  });

  it('keeps the reason of a loss until the next cast', () => {
    renderApp(<RudkoCoach />, { player: newcomer });
    enter('waiting');
    enter('bite');
    act(() => GameEvents.emit('escaped', 'late'));
    enter('escaped');
    enter('idle');
    expect(says()).toBe(uk.rudko.late);
    enter('waiting');
    expect(says()).toBe(uk.rudko.wait);
    enter('idle');
    expect(says()).toBe(uk.rudko.early);
  });

  it('tells apart taps and holding, and a full bar', () => {
    renderApp(<RudkoCoach />, { player: newcomer });
    enter('reeling');
    const press = (ms: number) =>
      act(() => {
        GameEvents.emit('playerReeling', true);
        vi.advanceTimersByTime(ms);
        GameEvents.emit('playerReeling', false);
      });
    [900, 900, 900].forEach(press);
    expect(says()).toBe(uk.rudko.hold);
    [100, 100, 100].forEach(press);
    expect(says()).toBe(uk.rudko.dontTap);

    act(() => {
      GameEvents.emit('playerReeling', true);
      GameEvents.emit('tension', { value: 1 });
    });
    expect(says()).toBe(uk.rudko.ease);
    act(() => GameEvents.emit('tension', { value: 0.3 }));
    expect(says()).toBe(uk.rudko.hold);
  });

  it('does not come to those who have caught something', () => {
    renderApp(<RudkoCoach />, {
      player: { ...newcomer, fishCatches: caught('perch') },
    });
    expect(says()).toBeUndefined();
    expect(
      hasCaughtFish({ lakeStats: [], fishCatches: caught('old_boot') }),
    ).toBe(false);
  });
});
