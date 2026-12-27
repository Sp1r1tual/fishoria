import type {
  IHookConfig,
  ISpinningLureState,
  RetrieveSpeedType,
} from '@/common/types';

import { INTEREST_RATES, SPINNING_LURE } from '@/common/configs/game';

interface ISpinningLureUpdateParams {
  hookX: number;
  hookY: number;
  castX: number;
  castY: number;
  currentLureDepthM: number;
  canvasWidth: number;
  canvasHeight: number;
  playerReeling: boolean;
  /** How long the reel has been turning without a stop. */
  pullSec?: number;
  deltaTime: number;
  hookConfig: IHookConfig;
  retrieveSpeed: RetrieveSpeedType;
  lakeMaxDepthM: number;
  getDepthAt: (x: number, y: number) => number;
  isPositionAllowed?: (x: number, y: number) => boolean;
}

const SINK_SPEEDS = {
  vibrotail: SPINNING_LURE.vibrotailSinkSpeed,
  spoon: SPINNING_LURE.spoonSinkSpeed,
  none: 0,
};

function liftLure(
  depthM: number,
  groundDepthM: number,
  pullSec: number,
  depthScale: number,
): number {
  const { liftSpeed, hopHeightM, generalRiseSpeed } = SPINNING_LURE;
  const hopDepthM = groundDepthM - hopHeightM * Math.sqrt(depthScale);
  const risenM = depthM - generalRiseSpeed * pullSec;
  if (risenM <= hopDepthM) return risenM;
  return Math.max(hopDepthM, depthM - liftSpeed * depthScale * pullSec);
}

export function updateSpinningLure(
  params: ISpinningLureUpdateParams,
): ISpinningLureState {
  const {
    canvasHeight: H,
    hookConfig,
    deltaTime,
    playerReeling,
    retrieveSpeed,
  } = params;
  const speedMult = INTEREST_RATES.spinning.speedMultipliers[retrieveSpeed];
  const depthScale = Math.max(
    1,
    params.lakeMaxDepthM / SPINNING_LURE.referenceDepthM,
  );

  const hookX = params.hookX;
  let hookY = params.hookY;
  let castX = params.castX;
  let castY = params.castY;
  let currentLureDepthM = params.currentLureDepthM;
  let reachedShore = false;

  const lureType = hookConfig.lureType;
  const dtSec = deltaTime;

  const posAllowed = params.isPositionAllowed
    ? params.isPositionAllowed(hookX, hookY)
    : true;
  const groundDepthM = posAllowed ? params.getDepthAt(hookX, hookY) : 0;

  if (playerReeling) {
    const pullSpeed =
      SPINNING_LURE.reelingPullSpeedBase * dtSec * speedMult * (H / 800);

    const shoreBoundary = H * SPINNING_LURE.shoreBoundaryFraction;
    const nextY = hookY + pullSpeed;

    const nextAllowed = params.isPositionAllowed
      ? params.isPositionAllowed(hookX, nextY)
      : true;

    if (!nextAllowed || hookY >= shoreBoundary) {
      reachedShore = true;
    } else {
      hookY = nextY;
      castX = hookX;
      castY = hookY;
    }

    if (lureType === 'wobbler') {
      const runningDepthM =
        groundDepthM * SPINNING_LURE.wobblerRunningDepth[retrieveSpeed];
      const step =
        speedMult * SPINNING_LURE.wobblerDiveSpeed * depthScale * dtSec;
      currentLureDepthM =
        currentLureDepthM < runningDepthM
          ? Math.min(runningDepthM, currentLureDepthM + step)
          : Math.max(runningDepthM, currentLureDepthM - step);
    } else if (
      lureType &&
      retrieveSpeed === 'slow' &&
      (params.pullSec ?? 0) > SPINNING_LURE.dragAfterSec
    ) {
      currentLureDepthM += SINK_SPEEDS[lureType] * depthScale * dtSec;
    } else {
      currentLureDepthM = Math.max(
        SPINNING_LURE.minDepth,
        liftLure(
          currentLureDepthM,
          groundDepthM,
          speedMult * dtSec,
          depthScale,
        ),
      );
    }
  } else if (lureType === 'wobbler') {
    currentLureDepthM = Math.max(
      SPINNING_LURE.minDepth,
      currentLureDepthM - SPINNING_LURE.wobblerFloatSpeed * dtSec,
    );
  } else if (lureType) {
    currentLureDepthM += SINK_SPEEDS[lureType] * depthScale * dtSec;
  }

  currentLureDepthM = Math.min(currentLureDepthM, groundDepthM);

  return {
    hookX,
    hookY,
    castX,
    castY,
    currentLureDepthM,
    groundDepthM,
    reachedShore,
  };
}
