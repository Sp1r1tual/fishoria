import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ILakeSceneCallbacks, RetrieveSpeedType } from '@/common/types';
import {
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
import { updateSpinningLure } from '@/game/domain/mechanics/SpinningLureSystem';
import { createTension } from '@/game/domain/mechanics/TensionSystem';

const W = 1280;
const H = 640;
const WATER_Y = 0.5;
const STEP = 1 / 30;
const TACKLE_KG = 10;

/** The same numbers every run, so nothing here depends on luck. */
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

/** Fights to the end; `play` says whether the player reels right now. */
const fight = (
  weight: number,
  play: (view: IPlayerView) => boolean,
  { isTrash = false, speciesId = 'pike', tackleKg = TACKLE_KG } = {},
) => {
  const gear = <T extends { maxWeight: number }>(item: T): T => ({
    ...item,
    maxWeight: tackleKg,
  });
  const callbacks = {
    onTensionChange: vi.fn(),
    onGearBroke: vi.fn(),
    onLineBroke: vi.fn(),
  } as unknown as ILakeSceneCallbacks;

  const fish = new Fish(FISH_SPECIES[speciesId], W / 2, H * 0.7);
  fish.weight = weight;
  fish.isTrash = isTrash;
  const { position } = fish;
  const isInWater = (x: number, y: number) =>
    x >= 0 && x <= W && y >= H * WATER_Y && y <= H;

  let tension = createTension();
  let lastMove: IPlayerView['move'] = 'swim';
  const moves: IPlayerView['move'][] = [];
  let maxTension = 0;
  let place = { ...position };
  let stillSec = 0;
  let maxStillSec = 0;

  for (let time = 0; time < 180; time += STEP) {
    const { move } = fish.fight;
    if (move !== lastMove && move !== 'swim') moves.push(move);
    lastMove = move;
    maxTension = Math.max(maxTension, tension.value);

    const result = updateReelingPhase(
      {
        hookedFish: fish,
        tension,
        playerReeling: play({ tension: tension.value, move }),
        playerRelaxing: false,
        deltaTime: STEP,
        canvasWidth: W,
        canvasHeight: H,
        rodConfig: gear(SHOP_RODS[0]),
        reelConfig: gear(SHOP_REELS[0]),
        lineConfig: gear(SHOP_LINES[0]),
        hookConfig: gear(SHOP_HOOKS[0]),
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
        maxTension,
        maxStillSec,
      };
    }
  }
  throw new Error('the fight never ended');
};

const holdTheButton = () => true;
const neverReel = () => false;
/** Gives line to a dashing fish and takes it in when the fish turns back. */
const createCarefulPlayer = () => {
  let isReeling = true;
  return ({ tension, move }: IPlayerView) => {
    if (move === 'charge') isReeling = true;
    else if (move === 'run' || tension > 0.85) isReeling = false;
    else if (tension < 0.5) isReeling = true;
    return isReeling;
  };
};

/** Watches only the bar and sees it with a delay. */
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

/** The same fight many times: what usually happens. */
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
      expect(maxTension).toBeLessThan(0.65);
    });

    it.each([13, 15, 20, 40])('almost surely breaks on a %s kg fish', (kg) => {
      const { share, fights } = repeat(30, () =>
        fight(kg, createCarefulPlayer()),
      );
      expect(share('broken')).toBeGreaterThan(0.9);
      // It is a fight, not a snap at the first touch.
      expect(Math.min(...fights.map(({ time }) => time))).toBeGreaterThan(2);
    });

    it('can still hold a fish a little above it', () => {
      const { share } = repeat(20, () => fight(10.6, createCarefulPlayer()));
      expect(share('caught')).toBeGreaterThan(0.5);
    });
  });

  describe('moves', () => {
    it.each([0.5, 2, 5, 9])(
      'keep a %s kg fish from hanging in one place',
      (kg) => {
        const { fights } = repeat(20, () => fight(kg, neverReel));
        const stillSec = fights.map(({ maxStillSec }) => maxStillSec);
        // It takes a moment to turn around, but no more.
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

describe('lures', () => {
  /** Stop-and-go after the lure has sunk for `sinkSec`. */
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
