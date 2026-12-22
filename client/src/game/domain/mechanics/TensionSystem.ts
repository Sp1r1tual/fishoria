import type { ITensionState, ITensionUpdateParams } from '@/common/types';

import { TENSION } from '@/common/configs/game';

export const createTension = (): ITensionState => ({
  value: 0,
  strain: 0,
  isBroken: false,
  isEscaped: false,
  escapeProgress: 0,
});

/** Tension gained per second of reeling. */
function getReelingRate({
  load,
  fishAggression,
  runPower,
  stamina,
}: ITensionUpdateParams): number {
  const temper =
    TENSION.temper.calm + TENSION.temper.aggressive * fishAggression;
  let rate =
    TENSION.reelingBase +
    TENSION.loadRate * Math.pow(load, TENSION.loadExponent) * temper;

  if (load > 1) rate *= 1 + (load - 1) * TENSION.overloadGrowth;

  const calm =
    TENSION.tiredMultiplier + (1 - TENSION.tiredMultiplier) * stamina;
  rate *= calm + (TENSION.runMultiplier - calm) * runPower;

  return Math.min(rate, TENSION.maxRate);
}

export class TensionSystem {
  static update(params: ITensionUpdateParams): ITensionState {
    const { current, load, runPower, playerReeling, playerRelaxing } = params;
    const dtSec = params.deltaTime;
    const isOverloaded = load > 1;
    let value = current.value;

    if (playerReeling) {
      const { base, perLoad } = TENSION.lightCeiling;
      const ceiling = Math.min(1, base + load * perLoad);
      value =
        value > ceiling
          ? Math.max(ceiling, value - TENSION.releaseRate * dtSec)
          : Math.min(ceiling, value + getReelingRate(params) * dtSec);
    } else if (playerRelaxing) {
      value -= TENSION.relaxRate * dtSec;
    } else {
      // The running fish keeps the line tight on its own.
      const drag =
        runPower *
        Math.min(TENSION.runDrag.max, load * TENSION.runDrag.perLoad);
      value =
        value > drag
          ? Math.max(drag, value - TENSION.releaseRate * dtSec)
          : Math.min(drag, value + TENSION.releaseRate * dtSec);
    }
    value = Math.max(0, value);

    const isAtLimit = playerReeling && value >= 1;

    const canBreak = params.weakestGear.load > TENSION.breakLoad;

    let strainLimit: number = TENSION.strainLimitSec;
    if (canBreak) strainLimit = TENSION.strainLimitBreakSec;
    else if (isOverloaded) strainLimit = TENSION.strainLimitOverloadedSec;
    const strain = Math.max(
      0,
      Math.min(
        1,
        current.strain +
          (dtSec / strainLimit) * (isAtLimit ? 1 : -TENSION.strainRecovery),
      ),
    );
    if (strain >= 1 && canBreak) {
      return {
        ...current,
        value: 1,
        strain,
        isBroken: true,
        brokenGearType: params.weakestGear.type,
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

    // A slack line lets the fish shake the hook off; during a run it is tight.
    const isSlack =
      !playerReeling &&
      !playerRelaxing &&
      runPower < 0.1 &&
      params.timeHooked > TENSION.escapeGracePeriod;
    const escapeProgress = Math.max(
      0,
      Math.min(
        TENSION.escapeThreshold,
        current.escapeProgress +
          dtSec *
            (isSlack
              ? TENSION.escapeAccumulationRate
              : -TENSION.escapeResetRate),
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
      isBroken: false,
      isOverloaded,
      escapeProgress,
    };
  }
}
