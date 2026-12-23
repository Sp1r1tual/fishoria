import type { IFishSpeciesConfig } from '@/common/types';

import { FIGHT, REELING_PHYSICS } from '@/common/configs/game';

/**
 * How a hooked fish fights: it runs, gets tired, rests and runs again. The
 * player gives line during a run and reels between them.
 */
export interface IFightState {
  /** Seconds since the hook-up. */
  elapsed: number;
  /** 1 – fresh, 0 – tired out: no runs until it has rested. */
  stamina: number;
  isResting: boolean;
  /** How many times it has been tired out. */
  rests: number;
  isRunning: boolean;
  /** Seconds left of the current run or rest. */
  timer: number;
  /** 0–1, follows `isRunning` smoothly: a run can be felt before its peak. */
  runPower: number;
  /** Direction of the run in radians; -PI/2 is away from the shore. */
  runAngle: number;
  /** 0–1, follows the player's reeling: the reel has weight. */
  reelPower: number;
  hasSeenShore: boolean;
  /** Its own rhythm of swimming, so no two fish move alike. */
  swimPhase: number;
}

interface IFightParams {
  behavior: IFishSpeciesConfig['behavior'];
  /** Fish weight against the weakest piece of tackle; 1 is its limit. */
  load: number;
  /** 1 – the far edge of the water, 0 – the shore. */
  shoreDistance: number;
  isReeling: boolean;
  isTrash: boolean;
  deltaTime: number;
}

const approach = (value: number, target: number, step: number): number =>
  value < target
    ? Math.min(target, value + step)
    : Math.max(target, value - step);

export const createFight = (): IFightState => ({
  elapsed: 0,
  stamina: 1,
  isResting: false,
  rests: 0,
  isRunning: false,
  timer: FIGHT.firstRest.min + Math.random() * FIGHT.firstRest.range,
  runPower: 0,
  runAngle: -Math.PI / 2,
  reelPower: 0,
  hasSeenShore: false,
  swimPhase: Math.random() * 100,
});

/** Away from the shore or aside, the more timid the fish the more aside. */
const pickRunAngle = (fear: number): number => {
  const away = -Math.PI / 2;
  if (Math.random() < 0.25 + fear * 0.35) {
    const side = Math.random() < 0.5 ? 1 : -1;
    return away + side * Math.PI * (0.3 + Math.random() * 0.2);
  }
  return away + (Math.random() - 0.5) * Math.PI * 0.45;
};

/** How the fish swims between its runs, px/s at the reference height. */
export function getCruise(
  { elapsed, stamina, reelPower, swimPhase }: IFightState,
  mobility: number,
): { x: number; y: number } {
  const { side, sideMobility, away, awayMobility } = FIGHT.cruise;
  const vigour = FIGHT.cruiseTired + (1 - FIGHT.cruiseTired) * stamina;
  const time = swimPhase + elapsed * (0.8 + mobility * 0.8);
  const sway = 0.7 * Math.sin(time) + 0.5 * Math.sin(time * 2.3);
  const push = 0.75 + 0.25 * Math.sin(time * 1.7);

  return {
    x: sway * (side + sideMobility * mobility) * vigour,
    y: -push * (away + awayMobility * mobility) * vigour * (1 - reelPower),
  };
}

/** Where the fish looks, radians: PI/2 is to the shore. */
export function getHeading(fight: IFightState, mobility: number): number {
  if (fight.runPower > 0.25) return fight.runAngle;
  // The line turns the head to the angler.
  if (fight.reelPower > 0.3) return Math.PI / 2;
  const { x, y } = getCruise(fight, mobility);
  return Math.atan2(y, x);
}

const updateStamina = (fight: IFightState, params: IFightParams): void => {
  const { load, isReeling, deltaTime } = params;
  const { base, perLoad, maxLoad } = FIGHT.staminaSec;
  const loss = 1 / (base + perLoad * Math.min(maxLoad, load));

  let change: number = FIGHT.staminaRestGain;
  if (fight.isRunning) change = -loss * FIGHT.staminaRunCost;
  else if (fight.isResting)
    change = FIGHT.secondWindGain[isReeling ? 'reeled' : 'free'];
  else if (isReeling) change = -loss;

  fight.stamina = Math.max(0, Math.min(1, fight.stamina + change * deltaTime));

  if (fight.stamina === 0 && !fight.isResting) {
    fight.isResting = true;
    fight.rests++;
  } else if (fight.isResting && fight.stamina >= FIGHT.secondWind) {
    const { min, range } = FIGHT.secondWindPause;
    fight.isResting = false;
    fight.timer = min + Math.random() * range;
  }
};

export function updateFight(fight: IFightState, params: IFightParams): void {
  const { behavior, load, shoreDistance, isReeling, isTrash, deltaTime } =
    params;

  // A fish hooked at the very shore has nothing new to see there.
  if (fight.elapsed === 0 && shoreDistance < FIGHT.shoreRunDistance) {
    fight.hasSeenShore = true;
  }
  fight.elapsed += deltaTime;
  fight.timer -= deltaTime;

  const canRun = !isTrash && load >= FIGHT.minRunLoad && !fight.isResting;

  if (fight.isRunning) {
    if (fight.timer <= 0 || !canRun) {
      const { calm, aggressive, range } = FIGHT.rest;
      fight.isRunning = false;
      fight.timer =
        calm +
        (aggressive - calm) * behavior.aggression +
        Math.random() * range;
    }
  } else if (canRun) {
    const seesShore =
      !fight.hasSeenShore &&
      load >= FIGHT.shoreRunMinLoad &&
      shoreDistance < FIGHT.shoreRunDistance;

    if (seesShore || fight.timer <= 0) {
      const { base, mobility, range } = FIGHT.run;
      fight.isRunning = true;
      fight.runAngle = seesShore
        ? -Math.PI / 2 + (Math.random() - 0.5) * 0.6
        : pickRunAngle(behavior.fear);
      fight.timer = seesShore
        ? FIGHT.shoreRunSec
        : base + behavior.mobility * mobility + Math.random() * range;
      if (seesShore) fight.hasSeenShore = true;
    }
  }

  const { perRest, min } = FIGHT.weariness;
  const strength =
    (FIGHT.runPowerTired + (1 - FIGHT.runPowerTired) * fight.stamina) *
    Math.max(min, Math.pow(perRest, fight.rests));
  fight.runPower = approach(
    fight.runPower,
    fight.isRunning ? strength : 0,
    FIGHT.runRampPerSec * deltaTime,
  );

  const spinSec = isReeling
    ? REELING_PHYSICS.reelSpinUpSec
    : REELING_PHYSICS.reelSpinDownSec;
  fight.reelPower = approach(
    fight.reelPower,
    isReeling ? 1 : 0,
    deltaTime / spinSec,
  );

  updateStamina(fight, params);
}
