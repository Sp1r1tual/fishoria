import type {
  BaitTypeType,
  IBiteFactors,
  IFishSpeciesConfig,
  IGroundbaitConfig,
  LureTypeType,
  RigTypeType,
  TimeOfDayType,
  WeatherType,
} from '@/common/types';

import { BITE_DETECTION, SHOP_HOOKS } from '@/common/configs/game';

export interface IBiteConditions {
  baitType: BaitTypeType;
  timeOfDay: TimeOfDayType;
  weather: WeatherType;
  hookDepthM: number;
  rigType?: RigTypeType;
  isOnBottom: boolean;
  activeGroundbait: IGroundbaitConfig | null;
}

interface IDepthRange {
  min: number;
  max: number;
}

const LURE_TYPES = new Map<string, LureTypeType | undefined>(
  SHOP_HOOKS.map((hook) => [hook.id, hook.lureType]),
);

/**
 * How well a lure works on the species; 0 for fish that ignore lures.
 * `lureId` is the shop id: heavy versions count as the lure they are made from.
 */
export function getLureMultiplier(
  species: IFishSpeciesConfig,
  lureId: string,
): number {
  if (!species.isPredator) return 0;

  const lureType = LURE_TYPES.get(lureId);
  return (lureType && species.lureMultipliers?.[lureType]) ?? 1;
}

/** A thrown mix works on the fish that name it as their favourite. */
export function getGroundbaitMultiplier(
  species: IFishSpeciesConfig,
  groundbait: IGroundbaitConfig | null,
): number {
  return groundbait && species.preferredGroundbait === groundbait.id
    ? groundbait.biteMultiplier
    : 1;
}

/** 1 inside the range the species likes, less the further from it. */
function getDepthScore(depthM: number, { min, max }: IDepthRange): number {
  if (depthM >= min && depthM <= max) return 1;
  const gap = Math.min(Math.abs(depthM - min), Math.abs(depthM - max));
  return Math.max(0, 1 - gap * BITE_DETECTION.verticalGapPenaltyFactor);
}

function getRigMultiplier({ rigType, isOnBottom }: IBiteConditions): number {
  if (rigType === 'spinning') return BITE_DETECTION.spinningBiteMultiplier;
  if (rigType === 'feeder') return BITE_DETECTION.feederBiteMultiplier;
  return isOnBottom ? BITE_DETECTION.floatBottomBiteMultiplier : 1;
}

/** Everything the chance of a bite is made of, for the game and its debug. */
export function getBiteFactors(
  species: IFishSpeciesConfig,
  depthRange: IDepthRange,
  conditions: IBiteConditions,
): IBiteFactors {
  const { baitType, timeOfDay, weather } = conditions;
  // Far from its depth the fish does not see the bait at all.
  const depth = getDepthScore(conditions.hookDepthM, depthRange);

  return {
    depth: depth < 0.1 ? 0 : depth,
    bait:
      conditions.rigType === 'spinning'
        ? getLureMultiplier(species, baitType)
        : Number(species.preferredBaits.includes(baitType)),
    time: species.activityByTimeOfDay[timeOfDay] ?? 0.5,
    weather: species.activityByWeather[weather] ?? 1,
    groundbait: getGroundbaitMultiplier(species, conditions.activeGroundbait),
    rig: getRigMultiplier(conditions),
  };
}

/** Chance per second. */
export const getBiteChance = (
  availability: number,
  { depth, bait, time, weather, groundbait, rig }: IBiteFactors,
): number => availability * depth * bait * time * weather * groundbait * rig;
