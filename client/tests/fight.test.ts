import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  ILakeSceneCallbacks,
  RetrieveSpeedType,
  RigTypeType,
} from '@/common/types';
import {
  FIGHT_STYLES,
  FISH_SPECIES,
  LAKES,
  SHOP_HOOKS,
  SHOP_LINES,
  SHOP_REELS,
  SHOP_RODS,
} from '@/common/configs/game';
import { getDefaultFloatDepthCm } from '@/common/utils/float-depth.util';
import { Fish } from '@/game/domain/fish/Fish';
import { getStrength, type IFightState } from '@/game/domain/fish/FishFight';
import { updateReelingPhase } from '@/game/domain/mechanics/ReelingSession';
import { SnagMechanic } from '@/game/domain/mechanics/SnagMechanic';
import { updateSpinningLure } from '@/game/domain/mechanics/SpinningLureSystem';
import { createTension } from '@/game/domain/mechanics/TensionSystem';

const W = 1280;
const H = 640;
const WATER_Y = 0.5;
const STEP = 1 / 30;
const TACKLE_KG = 10;

beforeEach(() => {
  let state = 7;
  vi.spyOn(Math, 'random').mockImplementation(() => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  });
});
afterEach(() => {
  vi.restoreAllMocks();
});

interface IPlayerView {
  tension: number;
  move: IFightState['move'];
}

const fight = (
  weight: number,
  play: (view: IPlayerView) => boolean,
  {
    isTrash = false,
    speciesId = 'pike',
    tackleKg = TACKLE_KG,
    place: startY = 0.7,
    rig = 'float' as RigTypeType,
  } = {},
) => {
  const gear = <T extends { maxWeight: number }>(item: T): T => ({
    ...item,
    maxWeight: tackleKg,
  });
  const hook = SHOP_HOOKS.find(({ rigType }) => rigType === rig);
  if (!hook) throw new Error(rig);
  const callbacks = {
    onTensionChange: vi.fn(),
    onGearBroke: vi.fn(),
    onLineBroke: vi.fn(),
  } as unknown as ILakeSceneCallbacks;

  const fish = new Fish(FISH_SPECIES[speciesId], W / 2, H * startY);
  fish.weight = weight;
  fish.isTrash = isTrash;
  const { position } = fish;
  const isInWater = (x: number, y: number) =>
    x >= 0 && x <= W && y >= H * WATER_Y && y <= H;

  let tension = createTension();
  let lastMove: IPlayerView['move'] = 'swim';
  const moves: IPlayerView['move'][] = [];
  const moveTimes: number[] = [];
  let maxTension = 0;
  let place = { ...position };
  let stillSec = 0;
  let maxStillSec = 0;
  let lastReeling = false;

  for (let time = 0; time < 180; time += STEP) {
    const { move } = fish.fight;
    if (move !== lastMove && move !== 'swim') {
      moves.push(move);
      moveTimes.push(time);
    }
    lastMove = move;
    maxTension = Math.max(maxTension, tension.value);
    lastReeling = play({ tension: tension.value, move });

    const result = updateReelingPhase(
      {
        hookedFish: fish,
        tension,
        playerReeling: lastReeling,
        playerRelaxing: false,
        deltaTime: STEP,
        canvasWidth: W,
        canvasHeight: H,
        rodConfig: gear(SHOP_RODS[0]),
        reelConfig: gear(SHOP_REELS[0]),
        lineConfig: gear(SHOP_LINES[0]),
        hookConfig: gear(hook),
        accumRodWear: 0,
        accumReelWear: 0,
        castDistanceM: 50,
        activeBaitId: 'worm',
        lakeId: 'forest_lake',
        lakeName: 'Forest Lake',
        trashChance: 0,
        waterBoundaryY: WATER_Y,
        getDepthAt: () => 2,
        isPositionAllowed: isInWater,
      },
      callbacks,
    );
    tension = result.tension;

    expect(isInWater(position.x, position.y)).toBe(true);
    const isAtPlace =
      Math.hypot(position.x - place.x, position.y - place.y) < 10;
    if (!isAtPlace) place = { ...position };
    stillSec = isAtPlace ? stillSec + STEP : 0;
    maxStillSec = Math.max(maxStillSec, stillSec);

    if (result.newPhase) {
      return {
        end: tension.escapeReason ?? result.newPhase,
        time,
        moves,
        moveTimes,
        maxTension,
        lastTension: tension.value,
        lastReeling,
        maxStillSec,
      };
    }
  }
  throw new Error('the fight never ended');
};

const holdTheButton = () => true;
const neverReel = () => false;
const createCarefulPlayer = () => {
  let isReeling = true;
  return ({ tension, move }: IPlayerView) => {
    if (move === 'charge') isReeling = true;
    else if (move === 'run' || tension > 0.85) isReeling = false;
    else if (tension < 0.5) isReeling = true;
    return isReeling;
  };
};

const createSlowPlayer = (reactionSec: number) => {
  const seen: number[] = [];
  let isReeling = true;
  return ({ tension }: IPlayerView) => {
    seen.push(tension);
    const now = seen.at(-1 - Math.round(reactionSec / STEP)) ?? 0;
    if (now > 0.8) isReeling = false;
    else if (now < 0.45) isReeling = true;
    return isReeling;
  };
};

const repeat = (times: number, play: () => ReturnType<typeof fight>) => {
  const fights = Array.from({ length: times }, play);
  return {
    fights,
    share: (end: string) =>
      fights.filter((result) => result.end === end).length / times,
    sec: fights.reduce((sum, { time }) => sum + time, 0) / times,
  };
};

describe('fight', () => {
  it('lets a small fish be reeled in without care', () => {
    for (const weight of [0.1, 0.3, 0.7]) {
      expect(fight(weight, holdTheButton).end).toBe('caught');
    }
  });

  it.each([4, 6, 9])('tears the hook out of an overpulled %s kg fish', (kg) => {
    expect(fight(kg, holdTheButton).end).toBe('strain');
  });

  it.each([3, 6, 9])('lands a %s kg fish when line is given', (kg) => {
    expect(fight(kg, createCarefulPlayer()).end).toBe('caught');
  });

  it.each([5, 9])('a %s kg fish leaves time to let the reel go', (kg) => {
    expect(fight(kg, createSlowPlayer(0.8)).end).toBe('caught');
  });

  describe.each(['float', 'spinning', 'feeder'] as const)('on %s', (rig) => {
    it.each([4, 9])('a %s kg fish has to be played', (kg) => {
      const held = repeat(20, () => fight(kg, holdTheButton, { rig }));
      expect(held.share('strain')).toBeGreaterThan(0.8);

      const players = [createCarefulPlayer, () => createSlowPlayer(0.8)];
      for (const createPlayer of players) {
        const { share } = repeat(20, () => fight(kg, createPlayer(), { rig }));
        expect(share('caught')).toBeGreaterThan(0.9);
      }
    });

    it('tackle breaks only when the player reels with a full bar', () => {
      for (const kg of [13, 16]) {
        const { fights } = repeat(20, () =>
          fight(kg, createSlowPlayer(0.8), { rig }),
        );
        const broken = fights.filter(({ end }) => end === 'broken');
        expect(broken.length).toBeGreaterThan(0);
        for (const { lastTension, lastReeling } of broken) {
          expect(lastTension).toBe(1);
          expect(lastReeling).toBe(true);
        }
      }
    });

    it.each([4, 9, 13, 30])(
      'a %s kg fish never breaks anything on a free line',
      (kg) => {
        const { share } = repeat(20, () => fight(kg, neverReel, { rig }));
        expect(share('slack') + share('heavy')).toBeCloseTo(1);
      },
    );

    it('nobody lands a fish twice as heavy as the tackle', () => {
      const { share } = repeat(60, () =>
        fight(6, createCarefulPlayer(), { tackleKg: 3, place: 0.999, rig }),
      );
      expect(share('caught')).toBe(0);
    });
  });

  it('is longer on a feeder than on a spinning rod', () => {
    const sec = (rig: RigTypeType) =>
      repeat(40, () => fight(9, createCarefulPlayer(), { rig })).sec;
    expect(sec('feeder')).toBeGreaterThan(sec('spinning') * 1.1);
  });

  describe('strength of the fish', () => {
    it('grows with its weight', () => {
      const strengths = [0.05, 0.3, 1, 5, 30, 100].map(getStrength);
      expect(strengths).toEqual([...strengths].sort((a, b) => a - b));
      expect(strengths[0]).toBe(0);
      expect(strengths.at(-1)).toBeCloseTo(1);
    });

    it('makes a heavy fish fight longer', () => {
      const [small, middle, big, giant] = [0.3, 2, 8, 40].map(
        (kg) =>
          repeat(15, () => fight(kg, createCarefulPlayer(), { tackleKg: 100 }))
            .sec,
      );
      expect(middle).toBeGreaterThan(small * 1.5);
      expect(big).toBeGreaterThan(middle * 1.3);
      expect(giant).toBeGreaterThan(big * 1.15);
      expect(giant).toBeLessThan(60);
    });

    it('does not vanish on strong tackle', () => {
      const options = { tackleKg: 100 };
      expect(fight(4, holdTheButton, options).end).toBe('strain');
      expect(fight(4, createCarefulPlayer(), options).end).toBe('caught');
    });
  });

  describe('limit of the tackle', () => {
    it.each([3, 9, 10])('is safe with a %s kg fish on a free line', (kg) => {
      const { end, maxTension } = fight(kg, neverReel);
      expect(end).toBe('slack');
      expect(maxTension).toBeLessThan(1);
    });

    it.each([13, 15, 20, 40])('almost surely breaks on a %s kg fish', (kg) => {
      const { share, fights } = repeat(30, () =>
        fight(kg, createSlowPlayer(0.8)),
      );
      expect(share('broken')).toBeGreaterThan(0.8);
      expect(Math.min(...fights.map(({ time }) => time))).toBeGreaterThan(2);
    });

    it.each([14, 20, 40])('keeps no one busy with a %s kg fish', (kg) => {
      const { share, fights } = repeat(30, () =>
        fight(kg, createSlowPlayer(0.1)),
      );
      expect(share('caught')).toBe(0);
      expect(Math.max(...fights.map(({ time }) => time))).toBeLessThan(90);
    });

    it('lets a skilled player land a fish up to 10% above it, and no more', () => {
      const landed = (kg: number, createPlayer = createCarefulPlayer) =>
        repeat(40, () => fight(kg, createPlayer())).share('caught');
      expect(landed(10)).toBe(1);
      for (const kg of [10.3, 10.9]) {
        expect(landed(kg)).toBeGreaterThan(0.8);
        expect(landed(kg, () => createSlowPlayer(0.8))).toBeLessThan(0.4);
      }
      expect(landed(11.1)).toBe(0);
      expect(landed(12)).toBe(0);
    });

    // The server refuses such a catch: see TACKLE_RESERVE there.
    it('does not give way to one twice as heavy, even at the very shore', () => {
      const players = [() => holdTheButton, createCarefulPlayer];
      for (const createPlayer of players) {
        const { share } = repeat(100, () =>
          fight(6, createPlayer(), { tackleKg: 3, place: 0.999 }),
        );
        expect(share('caught')).toBe(0);
      }
    });
  });

  describe('moves', () => {
    it.each([0.5, 2, 5, 9])(
      'keep a %s kg fish from hanging in one place',
      (kg) => {
        const { fights } = repeat(20, () => fight(kg, neverReel));
        const stillSec = fights.map(({ maxStillSec }) => maxStillSec);
        expect(Math.max(...stillSec)).toBeLessThan(3);
        const usual = stillSec.reduce((a, b) => a + b, 0) / stillSec.length;
        expect(usual).toBeLessThan(1.2);
      },
    );

    it('are different in one fight', () => {
      const { fights } = repeat(20, () => fight(9, createCarefulPlayer()));
      const all = new Set(fights.flatMap(({ moves }) => moves));
      expect([...all]).toEqual(
        expect.arrayContaining(['run', 'sweep', 'charge']),
      );
      for (const { moves } of fights) {
        expect(moves.length).toBeGreaterThanOrEqual(3);
        expect(new Set(moves).size).toBeGreaterThanOrEqual(2);
      }
    });
  });

  describe('the manner of the species', () => {
    const play = (speciesId: string, player = createCarefulPlayer) => {
      const result = repeat(40, () => fight(5, player(), { speciesId }));
      const count = (move: IPlayerView['move']) =>
        result.fights.flatMap(({ moves }) => moves).filter((m) => m === move)
          .length / result.fights.length;
      return { ...result, count };
    };

    it('has every style in some species', () => {
      const styles = Object.values(FISH_SPECIES).map((s) => s.fightStyle);
      expect(new Set(styles)).toEqual(new Set(Object.keys(FIGHT_STYLES)));
    });

    it('differs in moves', () => {
      const [pike, carp, asp, trout] = [
        'pike',
        'carp',
        'asp',
        'brown_trout',
      ].map((id) => play(id));
      expect(asp.count('sweep')).toBeGreaterThan(asp.count('run'));
      expect(carp.count('run')).toBeGreaterThan(carp.count('sweep') * 1.5);
      expect(pike.count('run')).toBeGreaterThan(carp.count('run') * 1.4);
      for (const { count } of [pike, carp, asp]) {
        expect(trout.count('charge')).toBeGreaterThan(count('charge'));
      }
    });

    it('wakes a zander up late and tires a bream soon', () => {
      const [zander, bream] = ['zander', 'bream'].map((id) => play(id));
      const early = ({ fights }: typeof zander) => {
        const times = fights.flatMap(({ moveTimes }) => moveTimes);
        return times.filter((sec) => sec < 5).length / times.length;
      };
      expect(early(bream)).toBeGreaterThan(early(zander) * 2);
      expect(bream.sec).toBeLessThan(zander.sec * 0.8);
    });

    it.each(['pike', 'carp', 'asp', 'brown_trout', 'zander', 'bream'])(
      'is not a matter of strength: %s has to be played and can be landed',
      (speciesId) => {
        const small = repeat(20, () =>
          fight(0.6, holdTheButton, { speciesId }),
        );
        expect(small.share('caught')).toBe(1);
        expect(play(speciesId).share('caught')).toBe(1);
        const held = play(speciesId, () => holdTheButton);
        expect(held.share('caught')).toBeLessThan(0.3);
      },
    );
  });

  it('loses a fish on a slack line', () => {
    expect(fight(0.5, neverReel).end).toBe('slack');
  });

  it('pulls trash out like a dead weight', () => {
    const boot = new Fish(FISH_SPECIES.catfish, 0, 0);
    boot.isTrash = true;
    boot.generateWeight();
    expect(boot.weight).toBeLessThan(2);
    expect(fight(boot.weight, holdTheButton, { isTrash: true })).toMatchObject({
      end: 'caught',
      moves: [],
    });
  });
});

describe('float depth on a new lake', () => {
  it.each(LAKES)('$id: some fish live there', (lake) => {
    const depthM = getDefaultFloatDepthCm(lake) / 100;
    const species = lake.fishSpawns.species ?? [];
    const here = species.filter(
      ({ preferredDepthRange: { min, max } }) => depthM >= min && depthM <= max,
    );
    expect(depthM).toBeLessThanOrEqual(lake.depthMap.maxDepth);
    expect(here.length).toBeGreaterThanOrEqual(species.length / 2);
  });
});

describe('a lure over the bottom', () => {
  /** Lets the lure down and leads it over a bottom that rises to the shore. */
  const lead = (
    [pullSec, pauseSec]: [number, number],
    { groundM = 3, riseMPerSec = 0, speed = 'normal' as RetrieveSpeedType },
  ) => {
    const hookConfig = SHOP_HOOKS.find(({ id }) => id === 'lure_vibrotail');
    if (!hookConfig) throw new Error('no lure');
    const snag = new SnagMechanic();
    let depthM = groundM;
    let ground = groundM;
    let bottomSec = 0;
    let pauses = 0;
    let falls = 0;
    let isSnagged = false;
    const heights: number[] = [];
    const sec = 20;
    for (let time = 0; time < sec; time += STEP) {
      const isReeling = time % (pullSec + pauseSec) < pullSec;
      if (isReeling) ground -= riseMPerSec * STEP;
      const next = updateSpinningLure({
        hookX: 640,
        hookY: 330,
        castX: 640,
        castY: 330,
        currentLureDepthM: depthM,
        canvasWidth: W,
        canvasHeight: H,
        playerReeling: isReeling,
        pullSec: time % (pullSec + pauseSec),
        deltaTime: STEP,
        hookConfig,
        retrieveSpeed: speed,
        lakeMaxDepthM: groundM,
        getDepthAt: () => ground,
      });
      if (!isReeling) {
        pauses++;
        if (next.currentLureDepthM > depthM) falls++;
      }
      depthM = next.currentLureDepthM;
      const isOnBottom = depthM >= ground - 0.05;
      if (isOnBottom) bottomSec += STEP;
      heights.push(ground - depthM);
      isSnagged ||= snag.updateSpinningSnag({
        rigType: 'spinning',
        isOnBottom,
        isMoving: isReeling,
        deltaTime: STEP,
      });
    }
    return {
      hopM: Math.max(...heights),
      onBottom: bottomSec / sec,
      falling: falls / Math.max(1, pauses),
      isSnagged,
    };
  };

  it('hops on short pulls and falls most of the pause', () => {
    const { hopM, falling } = lead([0.8, 1.6], { speed: 'slow' });
    expect(hopM).toBeGreaterThan(0.2);
    expect(hopM).toBeLessThan(0.5);
    expect(falling).toBeGreaterThan(0.6);
  });

  it('does not plough a bottom that rises to the shore', () => {
    const { onBottom } = lead([100, 0], { groundM: 12, riseMPerSec: 0.4 });
    expect(onBottom).toBeLessThan(0.05);
  });

  it('crawls along the bottom on long slow pulls only', () => {
    expect(lead([8, 0.5], { speed: 'slow' }).onBottom).toBeGreaterThan(0.6);
    expect(lead([8, 0.5], { speed: 'normal' }).onBottom).toBeLessThan(0.1);
  });

  it('seldom catches while hopping, often after lying on the bottom', () => {
    const snags = (retrieve: [number, number]) =>
      Array.from({ length: 200 }, () =>
        lead(retrieve, { speed: 'slow' }),
      ).filter(({ isSnagged }) => isSnagged).length / 200;
    const hopping = snags([0.8, 1.6]);
    expect(hopping).toBeLessThan(0.08);
    expect(snags([0.8, 6])).toBeGreaterThan(hopping);
  });
});

describe('lures', () => {
  const retrieve = (
    lureId: string,
    groundM: number,
    sinkSec: number,
    speed: RetrieveSpeedType = 'normal',
  ) => {
    const hookConfig = SHOP_HOOKS.find(({ id }) => id === lureId);
    if (!hookConfig) throw new Error(lureId);
    let state = { hookX: 640, hookY: 330, castX: 640, castY: 330 };
    let depthM = 0;
    const depths: number[] = [];

    for (let time = 0; time < sinkSec + 16; time += 0.05) {
      const isReeling = time > sinkSec && time % 1.6 < 1.25;
      const next = updateSpinningLure({
        ...state,
        currentLureDepthM: depthM,
        canvasWidth: W,
        canvasHeight: H,
        playerReeling: isReeling,
        deltaTime: 0.05,
        hookConfig,
        retrieveSpeed: speed,
        lakeMaxDepthM: groundM,
        getDepthAt: () => groundM,
      });
      state = next;
      depthM = next.currentLureDepthM;
      if (time > sinkSec) depths.push(depthM);
    }
    return depths;
  };

  it.each([
    ['lure_vibrotail', 4],
    ['lure_spoon', 4],
    ['lure_vibrotail', 12],
    ['lure_spoon', 12],
  ])('%s stays deep in %s m of water', (lure, groundM) => {
    const depths = retrieve(lure, groundM, 10);
    expect(Math.min(...depths)).toBeGreaterThan(groundM * 0.5);
  });

  it('wobbler works at its own depth and does not plough the bottom', () => {
    const last = (speed: RetrieveSpeedType) =>
      retrieve('lure_wobbler', 2, 0, speed).at(-1) ?? 0;
    expect(last('slow')).toBeLessThan(last('normal'));
    expect(last('normal')).toBeLessThan(last('fast'));
    expect(last('fast')).toBeLessThan(1.9);
  });
});
