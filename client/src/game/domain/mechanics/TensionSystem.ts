import type { ITensionState, ITensionUpdateParams } from '@/common/types';

import { TENSION } from '@/common/configs/game';

export const createTension = (): ITensionState => ({
  value: 0,
  strain: 0,
  damage: 0,
  isBroken: false,
  isEscaped: false,
  escapeProgress: 0,
});

/** Tension gained per second of reeling: in all, and by the player alone. */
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

const reelIn = (value: number, params: ITensionUpdateParams): number => {
  const { total, own } = getReelingRates(params);
  return Math.max(
    value + own * params.deltaTime,
    Math.min(TENSION.runCeiling, value + total * params.deltaTime),
  );
};

/** What a running fish holds on its own; a too heavy one is beyond the drag. */
const getRunDrag = ({ load, runPower }: ITensionUpdateParams): number => {
  const { perLoad, max, perOverload } = TENSION.runDrag;
  const drag = Math.min(max, load * perLoad);
  return runPower * Math.min(1, drag + Math.max(0, load - 1) * perOverload);
};

/** What the runs of a too heavy fish tear of the tackle per second. */
const getDamageRate = ({ load, runPower }: ITensionUpdateParams): number => {
  const { perSec, softness } = TENSION.overloadDamage;
  const overload = Math.max(0, load - 1);
  return runPower * perSec * (1 - Math.exp(-overload / softness));
};

export class TensionSystem {
  static update(params: ITensionUpdateParams): ITensionState {
    const { current, load, runPower, playerReeling, playerRelaxing } = params;
    const dtSec = params.deltaTime;
    const isOverloaded = load > 1;
    // The fish swims to the angler: there is nothing to pull.
    const isSlack = params.slackPower > 0.3;
    let value = current.value;

    if (playerReeling && isSlack) {
      value = Math.max(
        Math.min(value, TENSION.slackTension),
        value - TENSION.releaseRate * dtSec,
      );
    } else if (playerReeling) {
      const { base, perLoad } = TENSION.lightCeiling;
      const ceiling = Math.min(1, base + load * perLoad);
      value =
        value > ceiling
          ? Math.max(ceiling, value - TENSION.releaseRate * dtSec)
          : Math.min(ceiling, reelIn(value, params));
    } else if (playerRelaxing) {
      value -= TENSION.relaxRate * dtSec;
    } else {
      // The running fish keeps the line tight on its own.
      const drag = getRunDrag(params);
      value =
        value > drag
          ? Math.max(drag, value - TENSION.releaseRate * dtSec)
          : Math.min(drag, value + TENSION.releaseRate * dtSec);
    }
    value = Math.max(0, value);

    const isAtLimit = playerReeling && value >= 1;

    const strainLimit = isOverloaded
      ? TENSION.strainLimitOverloadedSec
      : TENSION.strainLimitSec;
    const damage = Math.min(1, current.damage + getDamageRate(params) * dtSec);
    const strain = Math.max(
      // Every run of a too heavy fish takes over where the last one stopped.
      runPower > 0.2 ? damage : 0,
      Math.min(
        1,
        current.strain +
          (dtSec / strainLimit) * (isAtLimit ? 1 : -TENSION.strainRecovery),
      ),
    );
    if (strain >= 1 && isOverloaded) {
      return {
        ...current,
        value: 1,
        strain,
        damage,
        isBroken: true,
        brokenGearType: params.weakestGear,
        isOverloaded: true,
      };
    }
    // Tackle that can hold the fish does not break, but the hook tears out.
    if (strain >= 1) {
      return {
        ...current,
        value: 0,
        strain: 1,
        isEscaped: true,
        escapeReason: 'strain',
      };
    }

    // A slack line lets the fish shake the hook off. A run keeps it tight, but
    // only the player can take the slack in.
    let escapeRate = 0;
    if (playerReeling || playerRelaxing) escapeRate = -TENSION.escapeResetRate;
    else if (isSlack) escapeRate = TENSION.escapeSlackRate;
    else if (runPower < 0.1 && params.timeHooked > TENSION.escapeGracePeriod)
      escapeRate = TENSION.escapeAccumulationRate;
    const escapeProgress = Math.max(
      0,
      Math.min(
        TENSION.escapeThreshold,
        current.escapeProgress + dtSec * escapeRate,
      ),
    );

    if (escapeProgress >= TENSION.escapeThreshold) {
      return {
        ...current,
        value: 0,
        isEscaped: true,
        escapeReason: 'slack',
        escapeProgress,
      };
    }

    return {
      ...current,
      value,
      strain,
      damage,
      isBroken: false,
      isOverloaded,
      escapeProgress,
    };
  }
}
