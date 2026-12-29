import type { ITensionState, ITensionUpdateParams } from '@/common/types';

import { clamp01 } from '@/common/utils/math.util';

import { mix } from '@/game/utils/MathUtils';
import { isImmovable } from './ReelingPhysics';

import { TENSION } from '@/common/configs/game';

export const createTension = (value = 0): ITensionState => ({
  value,
  drag: 0,
  strain: 0,
  isBroken: false,
  isEscaped: false,
  escapeProgress: 0,
});

function getReelingRates({
  load,
  fishAggression,
  runPower,
  stamina,
}: ITensionUpdateParams): { total: number; own: number } {
  const temper =
    TENSION.temper.calm + TENSION.temper.aggressive * fishAggression;
  let rate =
    TENSION.reelingBase +
    TENSION.loadRate * Math.pow(load, TENSION.loadExponent) * temper;

  if (load > 1) rate *= 1 + (load - 1) * TENSION.overloadGrowth;

  const calm =
    TENSION.tiredMultiplier + (1 - TENSION.tiredMultiplier) * stamina;
  const total = rate * (calm + (TENSION.runMultiplier - calm) * runPower);

  return {
    total: Math.min(total, TENSION.maxRate),
    own: Math.min(rate * calm, TENSION.maxRate),
  };
}

/** The pull of the fish alone, with the reel free. */
const getRunDrag = ({ load, runPower }: ITensionUpdateParams): number => {
  const { perLoad, max, perOverload } = TENSION.runDrag;
  const drag = Math.min(max, load * perLoad);
  return Math.min(1, runPower * (drag + Math.max(0, load - 1) * perOverload));
};

const reelIn = (value: number, params: ITensionUpdateParams): number => {
  const { feel, deltaTime } = params;
  const { total, own } = getReelingRates(params);
  const runCeiling = Math.max(TENSION.runCeiling, getRunDrag(params));
  return Math.max(
    value + own * feel.reeling * deltaTime,
    Math.min(runCeiling, value + total * feel.reeling * deltaTime),
  );
};

function getReelingCeiling(params: ITensionUpdateParams, drag: number): number {
  const { load, stamina, runPower } = params;
  const { lightCeiling, tiredCeiling } = TENSION;
  const light = Math.min(
    1,
    lightCeiling.base + load * lightCeiling.perLoad + drag,
  );

  const tiredness = Math.max(0, 1 - stamina / tiredCeiling.stamina);
  const tired = Math.min(1, tiredCeiling.value * Math.max(1, load));
  return Math.min(light, 1 - (1 - tired) * tiredness * (1 - runPower));
}

const approach = (
  value: number,
  target: number,
  rise: number,
  fall: number,
): number =>
  value > target
    ? Math.max(target, value - fall)
    : Math.min(target, value + rise);

/** The rod straightens, but not while the fish itself keeps the line tight. */
function holdFree(
  params: ITensionUpdateParams,
  drag: number,
  isSlack: boolean,
): number {
  const { current, feel, runPower, deltaTime } = params;
  const fall = feel.release * deltaTime;
  const loosened = Math.min(
    fall * (1 - runPower),
    fall - Math.max(0, current.drag - drag),
  );
  const held = approach(
    current.value - current.drag,
    isSlack ? 0 : feel.rest,
    feel.jerk * deltaTime,
    loosened,
  );
  return Math.min(1, held + drag);
}

function getValue(
  params: ITensionUpdateParams,
  drag: number,
  isSlack: boolean,
): number {
  const { feel, load, playerReeling, playerRelaxing, deltaTime } = params;
  const { value } = params.current;
  const fall = feel.release * deltaTime;

  if (playerReeling && isSlack) {
    return approach(value, Math.min(value, TENSION.slackTension), 0, fall);
  }
  if (playerReeling) {
    const ceiling = getReelingCeiling(params, drag);
    return value > ceiling
      ? Math.max(ceiling, value - fall)
      : Math.min(ceiling, reelIn(value, params));
  }
  // Nobody can give line fast enough to a fish that is too heavy.
  if (playerRelaxing && load <= 1) {
    return Math.max(0, value - TENSION.relaxRate * deltaTime);
  }
  return holdFree(params, drag, isSlack);
}

function getReserve({ current, tackleShare }: ITensionUpdateParams): {
  limitSec: number;
  recovery: number;
} {
  const { strainLimitSec, strainRecovery, nearLimit, overloadStrain } = TENSION;
  if (tackleShare > 1) {
    const { limitSec, worn, recovery } = overloadStrain;
    const isWorn = current.strain <= worn;
    return { limitSec, recovery: isWorn ? recovery : strainRecovery };
  }
  const { from } = nearLimit;
  const nearness = Math.max(0, (tackleShare - from) / (1 - from));
  return {
    limitSec: mix([strainLimitSec, nearLimit.strainLimitSec], nearness),
    recovery: mix([strainRecovery, nearLimit.strainRecovery], nearness),
  };
}

function getStrain(params: ITensionUpdateParams, value: number): number {
  const { current, feel, runPower, playerReeling, deltaTime } = params;
  const { runStrain } = TENSION;
  const reserve = getReserve(params);
  const limitSec = feel.strainSec * reserve.limitSec;
  const isOverpulled = playerReeling && value >= 1;
  const rate = isOverpulled ? 1 + runStrain * runPower : -reserve.recovery;
  return clamp01(current.strain + (deltaTime / limitSec) * rate);
}

function getEscapeRate(
  params: ITensionUpdateParams,
  value: number,
  isSlack: boolean,
): number {
  if (params.playerReeling) return -TENSION.escapeResetRate;
  if (isSlack) return TENSION.escapeSlackRate * params.feel.slack;

  const isLoose =
    value <= TENSION.slackTension &&
    params.runPower < 0.1 &&
    params.timeHooked > TENSION.escapeGracePeriod;
  return isLoose ? TENSION.escapeAccumulationRate * params.feel.slack : 0;
}

const isShakenOut = ({
  load,
  runPower,
  timeHooked,
}: ITensionUpdateParams): boolean =>
  isImmovable(load) && runPower > 0 && timeHooked >= TENSION.immovableHoldSec;

export class TensionSystem {
  static update(params: ITensionUpdateParams): ITensionState {
    const { current, feel, load, deltaTime } = params;
    const isOverloaded = load > 1;
    const isSlack = params.slackPower > 0.3;

    const runDrag = approach(
      current.drag,
      getRunDrag(params),
      feel.jerk * deltaTime,
      feel.release * deltaTime,
    );
    const value = getValue(params, runDrag, isSlack);
    const drag = Math.min(runDrag, value);
    const strain = getStrain(params, value);

    if (strain >= 1) {
      return isOverloaded
        ? {
            ...current,
            value,
            drag,
            strain,
            isBroken: true,
            brokenGearType: params.weakestGear,
            isOverloaded,
          }
        : {
            ...current,
            value: 0,
            drag: 0,
            strain,
            isEscaped: true,
            escapeReason: 'strain',
          };
    }

    const escapeProgress = Math.max(
      0,
      Math.min(
        TENSION.escapeThreshold,
        current.escapeProgress +
          deltaTime * getEscapeRate(params, value, isSlack),
      ),
    );

    const isTooHeavy = isShakenOut(params);
    if (escapeProgress >= TENSION.escapeThreshold || isTooHeavy) {
      return {
        ...current,
        value: 0,
        drag: 0,
        isEscaped: true,
        escapeReason: isTooHeavy ? 'heavy' : 'slack',
        escapeProgress,
      };
    }

    return {
      ...current,
      value,
      drag,
      strain,
      isBroken: false,
      isOverloaded,
      escapeProgress,
    };
  }
}
