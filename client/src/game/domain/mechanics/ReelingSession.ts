import type {
  GearPartType,
  IHookConfig,
  ILakeSceneCallbacks,
  IReelingResult,
  ITensionState,
  IRodConfig,
  IReelConfig,
  ILineConfig,
  RigTypeType,
} from '@/common/types';

import { TensionSystem } from './TensionSystem';
import { moveFish } from './ReelingPhysics';
import { generateCatch } from './CatchResult';
import type { Fish } from '@/game/domain/fish/Fish';
import {
  getLoad,
  getRunPower,
  getSlackPower,
  getStrength,
  isTakingLine,
  updateFight,
} from '@/game/domain/fish/FishFight';

import { GEAR_WEAR, REELING_PHYSICS } from '@/common/configs/game';

interface IReelingUpdateParams {
  hookedFish: Fish;
  tension: ITensionState;
  playerReeling: boolean;
  playerRelaxing: boolean;
  deltaTime: number;
  canvasWidth: number;
  canvasHeight: number;
  rodConfig: IRodConfig | null;
  reelConfig: IReelConfig | null;
  lineConfig: ILineConfig | null;
  hookConfig: IHookConfig | null;
  accumRodWear: number;
  accumReelWear: number;
  castDistanceM: number;
  activeBaitId: string;
  lakeId: string;
  lakeName: string;
  trashChance: number;
  waterBoundaryY: number;
  /** Depth of the water at a point of the canvas. */
  getDepthAt: (x: number, y: number) => number;
  isPositionAllowed?: (x: number, y: number) => boolean;
}

/** What gives way first, and how heavy the fish is for it. */
function getWeakestGear(params: IReelingUpdateParams): {
  type: GearPartType;
  load: number;
} {
  const gears: { type: GearPartType; maxWeight: number }[] = [
    { type: 'line', maxWeight: params.lineConfig?.maxWeight ?? 1 },
    { type: 'hook', maxWeight: params.hookConfig?.maxWeight ?? 1 },
    { type: 'reel', maxWeight: params.reelConfig?.maxWeight ?? 1 },
    { type: 'rod', maxWeight: params.rodConfig?.maxWeight ?? 1 },
  ];
  const weakest = gears.reduce((a, b) => (b.maxWeight < a.maxWeight ? b : a));
  return {
    type: weakest.type,
    load: params.hookedFish.weight / Math.max(0.01, weakest.maxWeight),
  };
}

export function updateReelingPhase(
  params: IReelingUpdateParams,
  callbacks: ILakeSceneCallbacks,
): IReelingResult {
  const {
    hookedFish,
    playerReeling,
    playerRelaxing,
    deltaTime,
    canvasHeight: H,
    rodConfig,
    reelConfig,
    hookConfig,
    castDistanceM,
    activeBaitId,
    lakeId,
    lakeName,
  } = params;

  const weakestGear = getWeakestGear(params);
  const { fight } = hookedFish;
  const strength = hookedFish.isTrash ? 0 : getStrength(hookedFish.weight);
  const load = getLoad(strength, weakestGear.load);

  updateFight(fight, {
    behavior: hookedFish.config.behavior,
    strength,
    shoreDistance:
      (H - hookedFish.position.y) /
      Math.max(1, H * (1 - params.waterBoundaryY)),
    sidePlace: hookedFish.position.x / params.canvasWidth,
    isReeling: playerReeling,
    isTrash: hookedFish.isTrash,
    deltaTime,
  });

  const tension = TensionSystem.update({
    current: params.tension,
    fishAggression: hookedFish.isTrash
      ? 0
      : hookedFish.config.behavior.aggression,
    load,
    weakestGear: weakestGear.type,
    runPower: getRunPower(fight),
    slackPower: getSlackPower(fight),
    stamina: fight.stamina,
    timeHooked: fight.elapsed,
    playerReeling,
    playerRelaxing,
    deltaTime,
  });

  const isRunning = isTakingLine(fight);
  callbacks.onTensionChange(
    tension.value,
    tension.isBroken,
    tension.isOverloaded,
    tension.escapeProgress,
    isRunning,
    tension.strain,
  );

  const wearMulti = 1.0 + tension.value * GEAR_WEAR.tensionWearMultiplier;
  const dtSec = deltaTime;
  let accumRodWear =
    params.accumRodWear + dtSec * GEAR_WEAR.rodWearPerSecond * wearMulti;
  let accumReelWear =
    params.accumReelWear +
    dtSec *
      (playerReeling ? GEAR_WEAR.reelWearReeling : GEAR_WEAR.reelWearIdle) *
      wearMulti;

  if (
    accumRodWear >= GEAR_WEAR.wearFlushThreshold ||
    accumReelWear >= GEAR_WEAR.wearFlushThreshold
  ) {
    callbacks.onGearDamaged?.(accumRodWear, accumReelWear);
    accumRodWear = 0;
    accumReelWear = 0;
  }

  if (tension.isBroken) {
    if (accumRodWear > 0 || accumReelWear > 0) {
      callbacks.onGearDamaged?.(accumRodWear, accumReelWear);
      accumRodWear = 0;
      accumReelWear = 0;
    }

    if (tension.brokenGearType === 'rod' || tension.brokenGearType === 'reel') {
      callbacks.onGearBroke(tension.brokenGearType);
    } else {
      const lostMeters = Math.max(
        1,
        Math.floor(1 + Math.random() * (castDistanceM - 1)),
      );
      callbacks.onLineBroke(
        lostMeters,
        tension.brokenGearType as 'line' | 'hook',
      );
    }
    return {
      tension,
      accumRodWear,
      accumReelWear,
      hookX: hookedFish.position.x,
      hookY: hookedFish.position.y,
      newPhase: 'broken',
      catchResult: null,
    };
  }

  if (tension.isEscaped) {
    return {
      tension,
      accumRodWear,
      accumReelWear,
      hookX: hookedFish.position.x,
      hookY: hookedFish.position.y,
      newPhase: 'escaped',
      catchResult: null,
    };
  }

  moveFish(hookedFish, {
    strength,
    load,
    reelSpeed: reelConfig?.speed ?? 1.0,
    isReeling: playerReeling,
    canvasWidth: params.canvasWidth,
    canvasHeight: H,
    deltaTime,
    isPositionAllowed: params.isPositionAllowed,
  });

  const hookX = hookedFish.position.x;
  const hookY = hookedFish.position.y;
  hookedFish.depth = params.getDepthAt(hookX, hookY);

  const scale = H / REELING_PHYSICS.referenceHeight;
  const isAtShore =
    H - hookY <= Math.max(10 * scale, REELING_PHYSICS.shoreBoundaryPx);

  // Nobody lifts out a fish that is dashing away.
  if (isAtShore && playerReeling && !(isRunning && fight.drive > 0.25)) {
    let method: RigTypeType = 'float';

    if (hookConfig?.rigType) {
      method = hookConfig.rigType;
    } else if (rodConfig?.rodCategory) {
      method = rodConfig.rodCategory.toLowerCase() as RigTypeType;
    }

    const result = generateCatch(
      hookedFish.config,
      hookedFish.weight,
      activeBaitId,
      method,
      lakeId,
      lakeName,
      hookedFish.isTrash,
    );

    return {
      tension,
      accumRodWear,
      accumReelWear,
      hookX,
      hookY,
      newPhase: 'caught',
      catchResult: result,
    };
  }

  return {
    tension,
    accumRodWear,
    accumReelWear,
    hookX,
    hookY,
    newPhase: null,
    catchResult: null,
  };
}
