import type { IFishSpeciesConfig } from '@/common/types';

import { FIGHT, REELING_PHYSICS } from '@/common/configs/game';

/**
 * How a hooked fish fights: it runs, rests and gets tired. The player gives
 * line during a run and reels between them.
 */
export interface IFightState {
  /** Seconds since the hook-up. */
  elapsed: number;
  /** 1 – fresh, 0 – tired out: no more runs. */
  stamina: number;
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
  isRunning: false,
  timer: FIGHT.firstRest.min + Math.random() * FIGHT.firstRest.range,
  runPower: 0,
  runAngle: -Math.PI / 2,
  reelPower: 0,
  hasSeenShore: false,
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

export function updateFight(fight: IFightState, params: IFightParams): void {
  const { behavior, load, shoreDistance, isReeling, isTrash, deltaTime } =
    params;

  // A fish hooked at the very shore has nothing new to see there.
  if (fight.elapsed === 0 && shoreDistance < FIGHT.shoreRunDistance) {
    fight.hasSeenShore = true;
  }
  fight.elapsed += deltaTime;
  fight.timer -= deltaTime;

  const canRun = !isTrash && load >= FIGHT.minRunLoad && fight.stamina > 0;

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

  const strength =
    FIGHT.runPowerTired + (1 - FIGHT.runPowerTired) * fight.stamina;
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

  const { base, perLoad, maxLoad } = FIGHT.staminaSec;
  const effort = fight.isRunning
    ? FIGHT.staminaRunCost
    : isReeling
      ? 1
      : FIGHT.staminaIdleCost;
  fight.stamina = Math.max(
    0,
    fight.stamina -
      (deltaTime * effort) / (base + perLoad * Math.min(maxLoad, load)),
  );
}
