import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ILakeSceneCallbacks, ITensionState } from '@/common/types';
import {
  BITE_DETECTION,
  LAKES,
  RIG_FEEL,
  SHOP_HOOKS,
  SHOP_LINES,
  SHOP_REELS,
  SHOP_RODS,
} from '@/common/configs/game';
import { updateReelingPhase } from '@/game/domain/mechanics/ReelingSession';
import { createFight } from '@/game/domain/fish/FishFight';
import {
  createTension,
  TensionSystem,
} from '@/game/domain/mechanics/TensionSystem';
import { LakeScene } from '@/game/engine/scenes/LakeScene';

type ReelingParams = Parameters<typeof updateReelingPhase>[0];

const strong = <T extends { maxWeight: number }>(item: T): T => ({
  ...item,
  maxWeight: 100,
});

const createParams = (weak: 'rod' | 'reel' | 'line' | 'hook') => {
  const gear = {
    rod: strong(SHOP_RODS[0]),
    reel: strong(SHOP_REELS[0]),
    line: strong(SHOP_LINES[0]),
    hook: strong(SHOP_HOOKS[0]),
  };
  gear[weak].maxWeight = 1;

  return {
    hookedFish: {
      config: { behavior: { aggression: 1 }, fightStyle: 'dasher' },
      weight: 50,
      stateTimer: 5,
      position: { x: 10, y: 20 },
      fight: createFight(),
    },
    tension: { ...createTension(), value: 0.999, strain: 0.99 },
    playerReeling: true,
    playerRelaxing: false,
    deltaTime: 0.1,
    canvasWidth: 800,
    canvasHeight: 600,
    rodConfig: gear.rod,
    reelConfig: gear.reel,
    lineConfig: gear.line,
    hookConfig: gear.hook,
    accumRodWear: 0,
    accumReelWear: 0,
    castDistanceM: 30,
    activeBaitId: 'worm',
    lakeId: 'forest_lake',
    lakeName: 'Forest Lake',
    waterBoundaryY: 0.5,
    getDepthAt: () => 2,
  } as unknown as ReelingParams;
};

const createCallbacks = () => ({
  onTensionChange: vi.fn(),
  onPhaseChange: vi.fn(),
  onDepthChange: vi.fn(),
  onGearDamaged: vi.fn(),
  onGearBroke: vi.fn(),
  onLineBroke: vi.fn(),
  onSnagEnd: vi.fn(),
});

describe('updateReelingPhase when the tackle breaks', () => {
  const callbacks = createCallbacks();
  const run = (weak: 'rod' | 'reel' | 'line' | 'hook') =>
    updateReelingPhase(
      createParams(weak),
      callbacks as unknown as ILakeSceneCallbacks,
    );

  beforeEach(() => {
    callbacks.onGearBroke.mockReset();
    callbacks.onLineBroke.mockReset();
  });

  it.each(['rod', 'reel'] as const)('reports a broken %s once', (weak) => {
    expect(run(weak).newPhase).toBe('broken');
    expect(callbacks.onGearBroke.mock.calls).toEqual([[weak]]);
    expect(callbacks.onLineBroke).not.toHaveBeenCalled();
  });

  it.each(['line', 'hook'] as const)('reports a broken %s once', (weak) => {
    expect(run(weak).newPhase).toBe('broken');
    expect(callbacks.onLineBroke).toHaveBeenCalledTimes(1);
    const [lostMeters, type] = callbacks.onLineBroke.mock.calls[0];
    expect(type).toBe(weak);
    expect(lostMeters).toBeGreaterThanOrEqual(1);
    expect(lostMeters).toBeLessThanOrEqual(30);
    expect(callbacks.onGearBroke).not.toHaveBeenCalled();
  });
});

describe('LakeScene when the tackle is lost', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const createScene = (weak: 'rod' | 'line') => {
    const callbacks = createCallbacks();
    const scene = new LakeScene(
      LAKES[0],
      callbacks as unknown as ILakeSceneCallbacks,
      'game',
    );
    const { hookedFish, tension, ...gear } = createParams(weak);
    Object.assign(scene, {
      hookedFish,
      tension,
      rodConfig: gear.rodConfig,
      reelConfig: gear.reelConfig,
      lineConfig: gear.lineConfig,
      hookConfig: gear.hookConfig,
      castDistanceM: 30,
      playerReeling: true,
      syncEnvironmentDepth: vi.fn(),
      bgRenderer: { addWave: vi.fn() },
    });
    return { scene, callbacks };
  };

  const step = (scene: LakeScene) =>
    (
      scene as unknown as {
        updateReelingPhaseVisuals(w: number, h: number, dt: number): void;
      }
    ).updateReelingPhaseVisuals(800, 600, 0.1);

  it('takes the rod, and not the line as well', () => {
    const { scene, callbacks } = createScene('rod');
    step(scene);
    expect(callbacks.onGearBroke).toHaveBeenCalledTimes(1);
    expect(callbacks.onLineBroke).not.toHaveBeenCalled();
  });

  it('takes the line once', () => {
    const { scene, callbacks } = createScene('line');
    step(scene);
    expect(callbacks.onLineBroke).toHaveBeenCalledTimes(1);
  });

  it('leaves a lost snag to onSnagEnd alone', () => {
    const { scene, callbacks } = createScene('line');
    scene.completeSnag(false);
    expect(callbacks.onSnagEnd).toHaveBeenCalledExactlyOnceWith(false);
    expect(callbacks.onLineBroke).not.toHaveBeenCalled();
  });
});

describe('LakeScene.toggleDebug', () => {
  const createScene = (canDebug?: () => boolean) => {
    const onDebugToggle = vi.fn();
    const scene = new LakeScene(
      LAKES[0],
      {
        ...createCallbacks(),
        onDebugToggle,
        canDebug,
      } as unknown as ILakeSceneCallbacks,
      'game',
    );
    Object.assign(scene, { updateLayerVisibility: vi.fn() });
    return { scene, onDebugToggle };
  };

  it.each([undefined, () => false])('does nothing for a player', (canDebug) => {
    const { scene, onDebugToggle } = createScene(canDebug);
    scene.toggleDebug();
    expect(onDebugToggle).not.toHaveBeenCalled();
  });

  it('can be closed by the one who is a moderator no more', () => {
    let isModerator = true;
    const { scene, onDebugToggle } = createScene(() => isModerator);
    scene.toggleDebug();
    expect(onDebugToggle).toHaveBeenLastCalledWith(true);

    isModerator = false;
    scene.toggleDebug();
    expect(onDebugToggle).toHaveBeenLastCalledWith(false);
    scene.toggleDebug();
    expect(onDebugToggle).toHaveBeenCalledTimes(2);
  });
});

describe('LakeScene when a fish is hooked', () => {
  it.each([1, 9.5, 30])('keeps the reel going with a %s kg fish', (weight) => {
    const callbacks = {
      ...createCallbacks(),
      onPlayerReeling: vi.fn(),
      onHookFish: vi.fn(),
    };
    const scene = new LakeScene(
      LAKES[0],
      callbacks as unknown as ILakeSceneCallbacks,
      'game',
    );
    const gear = { maxWeight: 10 };
    Object.assign(scene, {
      hookedFish: { weight, setState: vi.fn() },
      rodConfig: gear,
      reelConfig: gear,
      lineConfig: gear,
      hookConfig: { ...gear, quality: 1 },
    });
    scene.setPlayerReeling(true);

    const inside = scene as unknown as {
      hookFish(): void;
      playerReeling: boolean;
    };
    inside.hookFish();
    expect(scene.getPhase()).toBe('reeling');
    expect(inside.playerReeling).toBe(true);
    expect(callbacks.onPlayerReeling.mock.calls).toEqual([[true]]);
  });
});

describe('LakeScene.setBaseDepth', () => {
  it.each([
    ['float', 1.5],
    ['feeder', 5],
  ] as const)('of a %s in the water leaves the bait at %s m', (rig, depth) => {
    const scene = new LakeScene(
      LAKES[0],
      createCallbacks() as unknown as ILakeSceneCallbacks,
      'game',
    );
    Object.assign(scene, {
      phase: 'waiting',
      hookConfig: { ...SHOP_HOOKS[0], rigType: rig },
      groundDepthM: 5,
      hookDepthM: 5,
    });
    // Any change of the player sets it again: a thrown groundbait, for one.
    scene.setBaseDepth(150);
    const inside = scene as unknown as { getBaitDepth(): number };
    expect(inside.getBaitDepth()).toBe(depth);
  });
});

describe('LakeScene hints', () => {
  const waitForHints = (bait: string, availabilityList: [string, number][]) => {
    const callbacks = { ...createCallbacks(), onHint: vi.fn() };
    const scene = new LakeScene(
      LAKES[0],
      callbacks as unknown as ILakeSceneCallbacks,
      'game',
    );
    Object.assign(scene, {
      app: { screen: { width: 800, height: 600 } },
      activeBait: bait,
      hookConfig: { ...SHOP_HOOKS[0], rigType: 'float' },
      sectorSystem: { getSectorAt: () => ({ availabilityList }) },
    });
    const { hintAtSilence } = scene as unknown as {
      hintAtSilence(sec: number): void;
    };
    for (let sec = 0; sec < BITE_DETECTION.silentHintSec * 3; sec++) {
      hintAtSilence.call(scene, 1);
    }
    return callbacks.onHint.mock.calls.flat();
  };

  it('says once what is wrong with a hopeless cast', () => {
    const [{ speciesId }] = LAKES[0].fishSpawns.species ?? [];
    expect(waitForHints('no_such_bait', [[speciesId, 1]])).toEqual(['bait']);
    expect(waitForHints('worm', [['perch', 1]])).toEqual(['depth']);
    expect(waitForHints('worm', [])).toEqual(['place']);
  });
});

describe('TensionSystem', () => {
  const base = {
    current: createTension(0.5),
    feel: RIG_FEEL.float,
    fishAggression: 0.5,
    load: 0.6,
    tackleShare: 0.6,
    weakestGear: 'line',
    runPower: 0,
    slackPower: 0,
    stamina: 1,
    timeHooked: 1,
    playerReeling: false,
    playerRelaxing: false,
    deltaTime: 0.1,
  } satisfies Parameters<typeof TensionSystem.update>[0];

  it('rises while reeling and falls while giving line', () => {
    const reeling = TensionSystem.update({ ...base, playerReeling: true });
    const relaxing = TensionSystem.update({ ...base, playerRelaxing: true });
    expect(reeling.value).toBeGreaterThan(0.5);
    expect(relaxing.value).toBeLessThan(0.5);
  });

  it('tears the hook out instead of breaking tackle that can hold', () => {
    let state: ITensionState = base.current;
    for (let i = 0; i < 1000 && !state.isEscaped; i++) {
      state = TensionSystem.update({
        ...base,
        current: state,
        playerReeling: true,
      });
    }
    expect(state).toMatchObject({
      isEscaped: true,
      escapeReason: 'strain',
      isBroken: false,
    });
  });

  const play = (
    params: Partial<Parameters<typeof TensionSystem.update>[0]>,
    maxSec = 60,
  ) => {
    let state: ITensionState = params.current ?? base.current;
    let sec = 0;
    while (sec < maxSec && !state.isEscaped && !state.isBroken) {
      state = TensionSystem.update({
        ...base,
        tackleShare: params.load ?? base.load,
        ...params,
        current: state,
      });
      sec += base.deltaTime;
    }
    return { state, sec };
  };

  it('loses a fish that nobody fights', () => {
    const { state } = play({ timeHooked: 60 });
    expect(state.escapeReason).toBe('slack');
  });

  it('loses it sooner when it swims to the angler', () => {
    const calm = play({ timeHooked: 60 });
    const coming = play({ timeHooked: 60, slackPower: 1 });
    expect(coming.state.escapeReason).toBe('slack');
    expect(coming.sec).toBeLessThan(calm.sec * 0.7);

    const { state } = play({ slackPower: 1, playerReeling: true }, 5);
    expect(state.escapeProgress).toBe(0);
    expect(state.value).toBeLessThan(0.2);
  });

  it('holds any run while the reel is free', () => {
    const slack = { current: createTension(), runPower: 1, load: 1 };
    expect(play(slack).state.value).toBeCloseTo(0.9);
    for (const load of [1, 1.3, 3]) {
      const { state } = play({ runPower: 1, load });
      expect(state.value).toBeGreaterThan(0.8);
      expect(state).toMatchObject({ strain: 0, isBroken: false });
    }
  });

  it('adds a run to the tension the rod already has', () => {
    const load = 0.3;
    for (const from of [0, 0.2, 0.5]) {
      const run = { current: createTension(from), load, runPower: 1 };
      const { state } = play(run, 3);
      expect(state.value).toBeCloseTo(from + load);

      const after = play({ current: state, load }, 0.3).state.value;
      expect(after).toBeLessThan(from + load);
    }
    const tight = { current: createTension(0.9), load, runPower: 1 };
    expect(play(tight, 3).state).toMatchObject({ value: 1, strain: 0 });
  });

  it('breaks when the player reels against a too heavy fish', () => {
    const reeling = { runPower: 1, playerReeling: true };
    const heavy = play({ ...reeling, load: 1.3 });
    const giant = play({ ...reeling, load: 3 });
    expect(heavy.state).toMatchObject({
      isBroken: true,
      brokenGearType: 'line',
      value: 1,
    });
    expect(giant.sec).toBeLessThanOrEqual(heavy.sec);
  });

  it('forgives less near the limit of the tackle', () => {
    const full = { ...createTension(1), strain: 0.5 };
    const strainAfter = (tackleShare: number, playerReeling: boolean) =>
      TensionSystem.update({
        ...base,
        current: full,
        load: 1,
        tackleShare,
        playerReeling,
      }).strain;
    const shares = [0.5, 0.85, 1];
    const pulled = shares.map((share) => strainAfter(share, true));
    const rested = shares.map((share) => strainAfter(share, false));
    for (const strains of [pulled, rested]) {
      expect(strains).toEqual([...strains].sort((a, b) => a - b));
      expect(new Set(strains).size).toBe(shares.length);
    }
  });

  it('does not strain the tackle while the bar is not full', () => {
    const { state } = play({ playerReeling: true, load: 0.1 }, 3);
    expect(state.value).toBeLessThan(1);
    expect(state).toMatchObject({ strain: 0, isBroken: false });
  });

  it('never breaks at once because of the past runs', () => {
    const nearly = { ...createTension(1), strain: 0.99 };
    const tooHeavy = { load: 1.3, tackleShare: 1.3 };
    let state: ITensionState = nearly;
    for (let sec = 0; sec < 1; sec += base.deltaTime) {
      state = TensionSystem.update({ ...base, ...tooHeavy, current: state });
    }
    expect(state.value).toBeLessThan(1);
    expect(state.strain).toBeGreaterThan(0.4);
    expect(state.strain).toBeLessThanOrEqual(0.6);

    let sec = 0;
    while (!state.isBroken && sec < 10) {
      state = TensionSystem.update({
        ...base,
        ...tooHeavy,
        runPower: 1,
        playerReeling: true,
        current: state,
      });
      if (state.value >= 1) sec += base.deltaTime;
    }
    expect(state.isBroken).toBe(true);
    expect(sec).toBeGreaterThan(0.25);
  });

  it('lets an exhausted fish be led without tearing the hook out', () => {
    const reeling = { playerReeling: true };
    expect(play({ ...reeling, stamina: 0 }, 20).state).toMatchObject({
      strain: 0,
      isEscaped: false,
    });
    const heavy = play({ ...reeling, stamina: 0, load: 1.3 }, 20);
    expect(heavy.state.isBroken).toBe(true);
  });

  it('loses a fish on a slack line even while giving line', () => {
    const { state } = play({ timeHooked: 60, playerRelaxing: true });
    expect(state.escapeReason).toBe('slack');
  });

  it('feels different on each tackle', () => {
    const { float, spinning, feeder } = RIG_FEEL;
    const jerk = (feel: typeof float) =>
      TensionSystem.update({
        ...base,
        feel,
        current: createTension(),
        runPower: 1,
      }).value;
    expect(jerk(spinning)).toBeGreaterThan(jerk(float) * 1.5);

    const slackSec = (feel: typeof float) =>
      play({ feel, timeHooked: 60, slackPower: 1 }).sec;
    expect(slackSec(spinning)).toBeLessThan(slackSec(float));
    expect(slackSec(float)).toBeLessThan(slackSec(feeder));
  });
});
