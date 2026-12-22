import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ILakeSceneCallbacks, ITensionState } from '@/common/types';
import {
  BITE_DETECTION,
  LAKES,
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

/** A fish at the end of its fight, one step from the break. */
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
      config: { behavior: { aggression: 1 } },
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
    trashChance: 0,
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

  /** The scene without its canvas: only the state the step below needs. */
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

describe('LakeScene hints', () => {
  /** Waits with a bait that nobody takes there; returns the hints. */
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
    current: { ...createTension(), value: 0.5 },
    fishAggression: 0.5,
    load: 0.6,
    weakestGear: { type: 'line', load: 0.6 },
    runPower: 0,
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

  it('loses a fish that nobody fights', () => {
    let state: ITensionState = base.current;
    for (let i = 0; i < 1000 && !state.isEscaped; i++) {
      state = TensionSystem.update({
        ...base,
        current: state,
        timeHooked: 60,
      });
    }
    expect(state.isEscaped).toBe(true);
  });
});
