import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  ILakeSceneCallbacks,
  LureTypeType,
  RetrieveSpeedType,
} from '@/common/types';
import {
  FISH_SPECIES,
  LAKES,
  LURE_FOLLOW,
  LURE_STRIKE,
  SHOP_HOOKS,
} from '@/common/configs/game';
import { Fish } from '@/game/domain/fish/Fish';
import { LureFollower } from '@/game/domain/mechanics/LureFollower';
import { detectSectorBite } from '@/game/domain/mechanics/SectorBiteDetection';
import { LakeScene } from '@/game/engine/scenes/LakeScene';

const STEP = 1 / 30;

const seedRandom = () => {
  let state = 5;
  vi.spyOn(Math, 'random').mockImplementation(() => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  });
};

beforeEach(seedRandom);
afterEach(() => {
  vi.restoreAllMocks();
});

const RETRIEVES = {
  hold: [1000, 0],
  steady: [4, 0.4],
  stopGo: [1.4, 0.8],
  jig: [0.9, 1.4],
  twitch: [0.2, 0.2],
  drag: [6, 0.5],
} as const;

interface ILeadOptions {
  isInReach?: boolean;
  isOnBottom?: boolean;
  lureType?: LureTypeType;
}

const lead = (
  speciesId: string,
  retrieve: keyof typeof RETRIEVES,
  speed: RetrieveSpeedType,
  { isInReach = true, isOnBottom = false, lureType }: ILeadOptions = {},
) => {
  const [pull, pause] = RETRIEVES[retrieve];
  const times = 100;
  const lost = new Set<string | null>();
  let strikes = 0;
  let onPause = 0;
  let sec = 0;

  for (let i = 0; i < times; i++) {
    const follower = new LureFollower(speciesId);
    let isMoving = true;
    for (let time = 0; time < 60 && follower.state === 'following';) {
      isMoving = time % (pull + pause) < pull;
      follower.update({
        deltaTime: STEP,
        isMoving,
        speed,
        isInReach,
        isOnBottom,
        lureType,
      });
      time += STEP;
      sec += STEP;
    }
    if (follower.state === 'lost') lost.add(follower.lostReason);
    else if (follower.state === 'attacking') {
      strikes++;
      if (!isMoving) onPause++;
    }
  }
  return {
    strikes: strikes / times,
    onPause: onPause / Math.max(1, strikes),
    sec: sec / times,
    lost: [...lost],
  };
};

describe('a predator behind the lure', () => {
  const predators = Object.values(FISH_SPECIES).filter(
    ({ isPredator }) => isPredator,
  );

  it.each(predators)('$id strikes when led as it likes', (species) => {
    const { id, retrieves } = species;
    if (!retrieves) throw new Error(`${id} has no retrieve style`);
    for (const { rhythm, speed, share } of retrieves) {
      if (share) continue;
      const isOnBottom = rhythm === 'drag';
      expect(lead(id, rhythm, speed, { isOnBottom }).strikes).toBe(1);
    }
  });

  it('strikes mostly in a pause unless it chases', () => {
    expect(lead('pike', 'stopGo', 'normal').onPause).toBeGreaterThan(0.5);
    expect(lead('zander', 'jig', 'slow').onPause).toBeGreaterThan(0.7);
    expect(lead('asp', 'steady', 'fast').onPause).toBeLessThan(0.1);
  });

  it('has a taste of its own', () => {
    expect(lead('asp', 'jig', 'fast')).toMatchObject({ strikes: 0 });
    expect(lead('zander', 'steady', 'slow').strikes).toBeLessThan(0.1);
  });

  it('comes slower at a wrong speed and turns back at the worst one', () => {
    const best = lead('zander', 'jig', 'slow');
    const usual = lead('zander', 'jig', 'normal');
    expect(usual.sec).toBeGreaterThan(best.sec * 1.5);
    expect(lead('zander', 'jig', 'fast')).toMatchObject({
      strikes: 0,
      lost: ['lureSlower'],
    });
    expect(lead('asp', 'steady', 'slow').lost).toEqual(['lureFaster']);
  });

  it('says what was wrong', () => {
    expect(lead('perch', 'hold', 'normal').lost).toEqual(['lureLongReel']);
    expect(lead('grayling', 'twitch', 'normal')).toMatchObject({
      strikes: 0,
      lost: ['lureHasty'],
    });
    const outOfReach = lead('pike', 'stopGo', 'normal', { isInReach: false });
    expect(outOfReach.lost).toEqual(['lureDepth']);
  });

  it('may like twitching, a wobbler best of all, but not every pike', () => {
    const twitch = (id: string, lureType: LureTypeType) =>
      lead(id, 'twitch', 'normal', { lureType });
    expect(twitch('brown_trout', 'vibrotail').sec).toBeGreaterThan(
      twitch('brown_trout', 'wobbler').sec * 1.3,
    );
    const { strikes } = twitch('pike', 'wobbler');
    expect(strikes).toBeGreaterThan(0.35);
    expect(strikes).toBeLessThan(0.65);
  });

  it('follows a dragged lure only while it crawls on the bottom', () => {
    const drag = (isOnBottom: boolean) =>
      lead('catfish', 'drag', 'slow', { isOnBottom }).strikes;
    expect(drag(true)).toBe(1);
    expect(drag(false)).toBeLessThan(0.2);
  });
});

describe('meeting a lure', () => {
  const meet = (
    speciesId: string,
    extra: Partial<Parameters<typeof detectSectorBite>[0]>,
  ) => {
    let contacts = 0;
    let silent = 0;
    for (let i = 0; i < 2000; i++) {
      const result = detectSectorBite({
        sectorSystem: {
          getSectorAt: () => ({ availabilityList: [[speciesId, 0.1]] }),
        } as unknown as Parameters<typeof detectSectorBite>[0]['sectorSystem'],
        follower: null,
        baitType: 'lure_vibrotail',
        hookPixelX: 1,
        hookPixelY: 1,
        canvasWidth: 2,
        canvasHeight: 2,
        timeOfDay: 'evening',
        weather: 'cloudy',
        deltaTime: 0.5,
        hookDepthM: 1,
        groundDepthM: 1.2,
        rigType: 'spinning',
        isMoving: false,
        isOnBottom: false,
        activeGroundbait: null,
        getPreferredDepthRange: () => ({ min: 0, max: 2 }),
        ...extra,
      });
      if (result.progressSpeciesId) contacts++;
      if (result.isSilent) silent++;
    }
    return { contacts, silent };
  };

  it('happens on a pull and on a fall, but not to a lure that lies', () => {
    const falling = meet('zander', { isDrifting: true });
    const pulled = meet('zander', { isMoving: true, retrieveSpeed: 'slow' });
    expect(falling.contacts).toBeGreaterThan(pulled.contacts);
    expect(pulled.contacts).toBeGreaterThan(0);
    expect(meet('zander', {}).contacts).toBe(0);
  });

  it('is more likely at the speed the fish likes', () => {
    const at = (retrieveSpeed: RetrieveSpeedType) =>
      meet('asp', { isMoving: true, retrieveSpeed }).contacts;
    expect(at('fast')).toBeGreaterThan(at('normal'));
    expect(at('normal')).toBeGreaterThan(at('slow'));
  });

  it('is known to be hopeless at a wrong depth', () => {
    expect(meet('pike', { isMoving: true }).silent).toBe(0);
    expect(meet('pike', { isMoving: true, hookDepthM: 9 }).silent).toBe(2000);
  });
});

describe('a strike at the lure', () => {
  const createScene = () => {
    const callbacks = {
      onPhaseChange: vi.fn(),
      onPlayerReeling: vi.fn(),
      onHookFish: vi.fn(),
      onHint: vi.fn(),
      onBite: vi.fn(),
      onTensionChange: vi.fn(),
    };
    const scene = new LakeScene(
      LAKES[0],
      callbacks as unknown as ILakeSceneCallbacks,
      'game',
    );
    const spoon = SHOP_HOOKS.find(({ id }) => id === 'lure_spoon');
    Object.assign(scene, {
      app: { screen: { width: 800, height: 600 } },
      hookConfig: { ...spoon, quality: 1 },
      sectorSystem: { getSectorAt: () => ({ availabilityList: [] }) },
      splashEffect: { spawn: vi.fn() },
      bgRenderer: { addWave: vi.fn() },
      syncEnvironmentDepth: vi.fn(),
      updateCtx: { deltaTime: 0.1 },
      phase: 'waiting',
      currentLureDepthM: 1.5,
    });
    const inside = scene as unknown as {
      hookedFish: Fish | null;
      activeFollower: LureFollower | null;
      strikeLure(fish: Fish, width: number): void;
      updateBitePhase(): void;
    };
    const strike = (isTrash = false) => {
      const fish = new Fish(FISH_SPECIES.pike, 400, 400);
      fish.isTrash = isTrash;
      fish.weight = 2;
      inside.hookedFish = fish;
      inside.strikeLure(fish, 800);
    };
    const wait = (sec: number) => {
      for (let i = 0; i < sec * 10 && scene.getPhase() === 'bite'; i++) {
        inside.updateBitePhase();
      }
    };
    return { scene, inside, callbacks, strike, wait };
  };
  const { min, range } = LURE_STRIKE.windowSec;

  it('gives a moment to hook the fish, even with the reel turning', () => {
    const { scene, strike, wait } = createScene();
    scene.setPlayerReeling(true);
    strike();
    expect(scene.getPhase()).toBe('bite');
    wait(min * 0.8);
    expect(scene.getPhase()).toBe('bite');
    scene.setPlayerReeling(false);
    scene.hookFishExternal();
    expect(scene.getPhase()).toBe('reeling');
  });

  it('leaves the lure in the water when the player is late', () => {
    const { scene, inside, callbacks, strike, wait } = createScene();
    strike();
    wait(min + range + 0.2);
    expect(scene.getPhase()).toBe('waiting');
    expect(inside.hookedFish).toBeNull();
    expect(callbacks.onHint).toHaveBeenCalledWith('strikeLate');

    scene.hookFishExternal();
    expect(scene.getPhase()).toBe('waiting');
  });

  it('rarely hooks itself on a tight line, but may come again', () => {
    const miss = (isReeling: boolean) => {
      const count = { hooked: 0, again: 0 };
      for (let i = 0; i < 300; i++) {
        const { scene, inside, strike, wait } = createScene();
        scene.setPlayerReeling(isReeling);
        strike();
        wait(2);
        if (scene.getPhase() === 'reeling') count.hooked++;
        else if (inside.activeFollower) count.again++;
      }
      return count;
    };
    const slack = miss(false);
    expect(slack.hooked).toBe(0);
    expect(slack.again).toBeGreaterThan(100);
    expect(slack.again).toBeLessThan(200);

    const tight = miss(true);
    expect(tight.hooked).toBeGreaterThan(300 * 0.05);
    expect(tight.hooked).toBeLessThan(300 * 0.2);
    expect(LURE_FOLLOW.strikeInterest).toBeGreaterThan(
      LURE_STRIKE.returnInterest,
    );
  });

  it('is surer the sooner the player answers', () => {
    const hookedAfter = (sec: number) => {
      let hooked = 0;
      for (let i = 0; i < 100; i++) {
        const { scene, callbacks, strike, wait } = createScene();
        strike();
        wait(sec);
        scene.hookFishExternal();
        if (scene.getPhase() === 'reeling') hooked++;
        else expect(callbacks.onHint).toHaveBeenCalledWith('strikeWeak');
      }
      return hooked;
    };
    expect(hookedAfter(0.4)).toBe(100);
    const late = hookedAfter(0.9);
    expect(late).toBeGreaterThan(50);
    expect(late).toBeLessThan(95);
  });

  it('does not take a press of the retrieve for an answer', () => {
    const { scene, strike, wait } = createScene();
    strike();
    wait(0.1);
    scene.hookFishExternal();
    scene.setPlayerReeling(true);
    wait(0.5);
    expect(scene.getPhase()).toBe('bite');
  });

  it('wants the reel held after twitching, taps do not hook', () => {
    const twitch = (holdSec: number) => {
      const { scene, callbacks, strike, wait } = createScene();
      const press = (sec: number) => {
        scene.hookFishExternal();
        scene.setPlayerReeling(true);
        wait(sec);
        scene.setPlayerReeling(false);
        wait(0.2);
      };
      strike();
      for (let i = 0; i < 10 && scene.getPhase() === 'bite'; i++) {
        press(i < 2 ? 0.2 : holdSec);
      }
      return { phase: scene.getPhase(), hint: callbacks.onHint.mock.lastCall };
    };
    expect(twitch(0.2)).toEqual({ phase: 'waiting', hint: ['strikeShort'] });
    expect(twitch(0.4)).toEqual({ phase: 'waiting', hint: ['strikeShort'] });
    expect(twitch(0.7).phase).toBe('reeling');
  });

  it('is no matter for trash: it just hangs on', () => {
    const { scene, strike } = createScene();
    strike(true);
    expect(scene.getPhase()).toBe('reeling');
  });
});
