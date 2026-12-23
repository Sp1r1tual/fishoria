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
import { createFight, getCruise } from '@/game/domain/fish/FishFight';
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
  isRunning: boolean;
}

/** Fights to the end; `play` says whether the player reels right now. */
const fight = (
  weight: number,
  play: (view: IPlayerView) => boolean,
  { isTrash = false, speciesId = 'pike' } = {},
) => {
  const gear = <T extends { maxWeight: number }>(item: T): T => ({
    ...item,
    maxWeight: TACKLE_KG,
  });
  const callbacks = {
    onTensionChange: vi.fn(),
    onGearBroke: vi.fn(),
    onLineBroke: vi.fn(),
  } as unknown as ILakeSceneCallbacks;

  const fish = new Fish(FISH_SPECIES[speciesId], W / 2, H * 0.7);
  fish.weight = weight;
  fish.isTrash = isTrash;
  let tension = createTension();
  let runs = 0;
  let wasRunning = false;
  let maxTension = 0;
  let quietSec = 0;
  let maxQuietSec = 0;

  for (let time = 0; time < 180; time += STEP) {
    const { isRunning } = fish.fight;
    if (isRunning && !wasRunning) runs++;
    wasRunning = isRunning;
    quietSec = isRunning ? 0 : quietSec + STEP;
    maxQuietSec = Math.max(maxQuietSec, quietSec);
    maxTension = Math.max(maxTension, tension.value);

    const result = updateReelingPhase(
      {
        hookedFish: fish,
        tension,
        playerReeling: play({ tension: tension.value, isRunning }),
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
        isPositionAllowed: (x, y) =>
          x >= 0 && x <= W && y >= H * WATER_Y && y <= H,
      },
      callbacks,
    );
    tension = result.tension;
    if (result.newPhase) {
      return {
        end: tension.escapeReason ?? result.newPhase,
        time,
        runs,
        maxTension,
        maxQuietSec,
        stamina: fish.fight.stamina,
      };
    }
  }
  throw new Error('the fight never ended');
};

const holdTheButton = () => true;
const neverReel = () => false;
/** Stops in a run and near the red, goes on when the line has eased. */
const createCarefulPlayer = () => {
  let isReeling = true;
  return ({ tension, isRunning }: IPlayerView) => {
    if (isRunning || tension > 0.85) isReeling = false;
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

describe('fight', () => {
  it('lets a small fish be reeled in without care', () => {
    for (const weight of [0.2, 1, 3]) {
      expect(fight(weight, holdTheButton).end).toBe('caught');
    }
  });

  it.each([6, 9, 11])(
    'tears the hook out of an overpulled %s kg fish',
    (kg) => {
      expect(fight(kg, holdTheButton).end).toBe('strain');
    },
  );

  it.each([3, 6, 9])('lands a %s kg fish when line is given', (kg) => {
    expect(fight(kg, createCarefulPlayer()).end).toBe('caught');
  });

  it('breaks the tackle only on a fish far above its limit', () => {
    expect(fight(TACKLE_KG * 1.3, holdTheButton).end).toBe('broken');
  });

  it('loses a fish on a slack line', () => {
    expect(fight(0.5, neverReel).end).toBe('slack');
  });

  it.each([3, 9, 13, 20, 40])(
    'a %s kg fish alone cannot break the tackle',
    (kg) => {
      const { end, maxTension } = fight(kg, neverReel);
      expect(end).toBe('slack');
      expect(maxTension).toBeLessThan(0.65);
    },
  );

  it.each([8, 12, 15, 20])(
    'a %s kg fish leaves time to let the reel go',
    (kg) => {
      expect(fight(kg, createSlowPlayer(0.8)).end).toBe('caught');
    },
  );

  it.each([5, 9, 15])('a %s kg fish rests and runs again', (kg) => {
    const { runs, maxQuietSec } = fight(kg, createCarefulPlayer());
    expect(runs).toBeGreaterThanOrEqual(2);
    expect(maxQuietSec).toBeLessThan(11);
  });

  it('swims on its own between the runs', () => {
    const state = createFight();
    const places = [0, 1, 2, 3].map((elapsed) =>
      getCruise({ ...state, elapsed, stamina: 0 }, 0.5),
    );
    expect(places.every(({ y }) => y < 0)).toBe(true);
    expect(new Set(places.map(({ x }) => x.toFixed(2))).size).toBe(4);
  });

  it('takes longer and brings more runs with a heavy fish', () => {
    const small = fight(1, createCarefulPlayer());
    const big = fight(9, createCarefulPlayer());
    expect(small.runs).toBe(0);
    expect(big.runs).toBeGreaterThanOrEqual(2);
    expect(big.time).toBeGreaterThan(small.time * 2);
    expect(big.time).toBeLessThan(40);
    expect(big.stamina).toBeLessThan(0.5);
  });

  it('pulls trash out like a dead weight', () => {
    const boot = new Fish(FISH_SPECIES.catfish, 0, 0);
    boot.isTrash = true;
    boot.generateWeight();
    expect(boot.weight).toBeLessThan(2);
    expect(fight(boot.weight, holdTheButton, { isTrash: true })).toMatchObject({
      end: 'caught',
      runs: 0,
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
