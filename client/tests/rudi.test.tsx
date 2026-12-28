import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  GamePhaseType,
  IPlayerProfile,
  ITacklePlace,
} from '@/common/types';
import { hasCaughtFish } from '@/common/utils/lake-stats.util';
import { RudiCoach } from '@/components/Rudi/RudiCoach';
import { chooseSide, type IBox } from '@/components/Rudi/rudi-place';
import { GameEvents } from '@/game/engine/GameEvents';
import type { LakeScene } from '@/game/engine/scenes/LakeScene';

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

const noScene = { current: null };

const enter = (phase: GamePhaseType) =>
  act(() => GameEvents.emit('phase', phase));
const says = () => document.querySelector('[role="status"]')?.textContent;

describe('Rudi', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['performance', 'setTimeout'] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('leads through the first catch', () => {
    renderApp(<RudiCoach sceneRef={noScene} />, { player: newcomer });
    expect(says()).toBe(uk.rudi.hello);
    enter('waiting');
    expect(says()).toBe(uk.rudi.wait);
    enter('bite');
    expect(says()).toBe(uk.rudi.bite);
    enter('reeling');
    expect(says()).toBe(uk.rudi.hold);
  });

  it('keeps the reason of a loss until the next cast', () => {
    renderApp(<RudiCoach sceneRef={noScene} />, { player: newcomer });
    enter('waiting');
    enter('bite');
    act(() => GameEvents.emit('escaped', 'late'));
    enter('escaped');
    enter('idle');
    expect(says()).toBe(uk.rudi.late);
    enter('waiting');
    expect(says()).toBe(uk.rudi.wait);
    enter('idle');
    expect(says()).toBe(uk.rudi.early);
  });

  it('tells apart taps and holding, and a full bar', () => {
    renderApp(<RudiCoach sceneRef={noScene} />, { player: newcomer });
    enter('reeling');
    const press = (ms: number) =>
      act(() => {
        GameEvents.emit('playerReeling', true);
        vi.advanceTimersByTime(ms);
        GameEvents.emit('playerReeling', false);
      });
    [900, 900, 900].forEach(press);
    expect(says()).toBe(uk.rudi.hold);
    [100, 100, 100].forEach(press);
    expect(says()).toBe(uk.rudi.dontTap);

    act(() => {
      GameEvents.emit('playerReeling', true);
      GameEvents.emit('tension', { value: 1 });
    });
    expect(says()).toBe(uk.rudi.ease);
    act(() => GameEvents.emit('tension', { value: 0.3 }));
    expect(says()).toBe(uk.rudi.resume);
  });

  it('greets only once', () => {
    renderApp(<RudiCoach sceneRef={noScene} />, { player: newcomer });
    expect(says()).toBe(uk.rudi.hello);
    enter('reeling');
    enter('idle');
    expect(says()).toBe(uk.rudi.cast);
  });

  it('does not come to those who have caught something', () => {
    renderApp(<RudiCoach sceneRef={noScene} />, {
      player: { ...newcomer, fishCatches: caught('perch') },
    });
    expect(says()).toBeUndefined();
    expect(
      hasCaughtFish({ lakeStats: [], fishCatches: caught('old_boot') }),
    ).toBe(false);
  });
});

/** The lake of a laptop: he sits in the right corner, his words beside him. */
const WIDTH = 1280;
const HEIGHT = 634;
const boxes: IBox[] = [
  { left: 842, top: 471, right: 1092, bottom: 539 },
  { left: 1106, top: 457, right: 1256, bottom: 634 },
];
const onLeft = boxes.map((box) => ({
  ...box,
  left: WIDTH - box.right,
  right: WIDTH - box.left,
}));

/** The rod stands to the left of the float and bends to it. */
const cast = (x: number, y: number): ITacklePlace => ({
  base: { x: Math.max(70, x - 150), y: HEIGHT },
  tip: { x: Math.max(70, x - 40), y: y - 90 },
  rig: { x, y },
});
const atRest: ITacklePlace = {
  base: { x: 70, y: HEIGHT },
  tip: { x: 70, y: 354 },
  rig: null,
};

const look = (
  side: 'left' | 'right',
  tackle: ITacklePlace | null,
  rest: { panels?: IBox[]; isFight?: boolean } = {},
) =>
  chooseSide(side, {
    boxes: side === 'right' ? boxes : onLeft,
    width: WIDTH,
    tackle,
    panels: rest.panels ?? [],
    isFight: rest.isFight ?? false,
  });

describe('the place of Rudi', () => {
  it('is on the right while nothing is there', () => {
    expect(look('right', null)).toBe('right');
    expect(look('right', atRest)).toBe('right');
    expect(look('right', cast(400, 500))).toBe('right');
  });

  it('gives way to the float, to the line and to the rod', () => {
    expect(look('right', cast(1180, 560))).toBe('left');
    // The float is above him, but the rod would come out of his back.
    expect(look('right', cast(1200, 400))).toBe('left');
  });

  it('is left again when the rod comes back to its place', () => {
    expect(look('left', cast(1180, 560))).toBe('left');
    expect(look('left', atRest)).toBe('right');
    expect(look('left', cast(200, 560))).toBe('right');
  });

  it('changes in a fight only when he hides the fish', () => {
    const overRod = cast(1200, 380);
    expect(look('right', overRod, { isFight: true })).toBe('right');
    expect(look('right', cast(1000, 560), { isFight: true })).toBe('left');
  });

  it('is not under an open chat', () => {
    const chat = { left: 990, top: 0, right: WIDTH, bottom: HEIGHT };
    expect(look('right', null, { panels: [chat] })).toBe('left');
    // The float matters more than the chat.
    expect(look('left', cast(200, 560), { panels: [chat] })).toBe('right');
  });

  it('changes at once after a cast, but never at a bite', () => {
    vi.useFakeTimers({
      toFake: ['performance', 'setTimeout', 'setInterval', 'clearInterval'],
    });
    // His words, he himself, and all the rest is the lake.
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: Element) {
        const isWords = this.getAttribute('role') === 'status';
        const isCat = !!this.previousElementSibling?.matches('[role="status"]');
        const { left, top, right, bottom } = isWords
          ? boxes[0]
          : isCat
            ? boxes[1]
            : { left: 0, top: 0, right: WIDTH, bottom: HEIGHT };
        return new DOMRect(left, top, right - left, bottom - top);
      },
    );

    let place = atRest;
    const sceneRef = {
      current: { getTacklePlace: () => place } as unknown as LakeScene,
    };
    renderApp(<RudiCoach sceneRef={sceneRef} />, { player: newcomer });
    const isLeft = () =>
      !!document.querySelector('[role="status"]')?.closest('[class*="left"]');
    const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

    wait(1000);
    expect(isLeft()).toBe(false);

    place = cast(1180, 560);
    enter('waiting');
    enter('bite');
    wait(1000);
    expect(isLeft()).toBe(false);

    enter('idle');
    enter('waiting');
    wait(600);
    expect(isLeft()).toBe(true);

    vi.restoreAllMocks();
    vi.useRealTimers();
  });
});
