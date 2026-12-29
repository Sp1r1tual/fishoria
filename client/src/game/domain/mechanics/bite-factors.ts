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

import { clamp01 } from '@/common/utils/math.util';

import {
  BITE_DETECTION,
  BOTTOM_LAYERS,
  OPEN_WATER,
  SHOP_HOOKS,
} from '@/common/configs/game';

export interface IBiteConditions {
  baitType: BaitTypeType;
  timeOfDay: TimeOfDayType;
  weather: WeatherType;
  hookDepthM: number;
  groundDepthM: number;
  rigType?: RigTypeType;
  isOnBottom: boolean;
  activeGroundbait: IGroundbaitConfig | null;
}

type IPlace = Pick<IBiteConditions, 'hookDepthM' | 'groundDepthM'>;

interface IDepthRange {
  min: number;
  max: number;
}

const LURE_TYPES = new Map<string, LureTypeType | undefined>(
  SHOP_HOOKS.map((hook) => [hook.id, hook.lureType]),
);

export const getLureType = (lureId: string): LureTypeType | undefined =>
  LURE_TYPES.get(lureId);

export function getLureMultiplier(
  species: IFishSpeciesConfig,
  lureId: string,
): number {
  if (!species.isPredator) return 0;

  const lureType = getLureType(lureId);
  return (lureType && species.lureMultipliers?.[lureType]) ?? 1;
}

export function getGroundbaitMultiplier(
  species: IFishSpeciesConfig,
  groundbait: IGroundbaitConfig | null,
): number {
  return groundbait && species.preferredGroundbait === groundbait.id
    ? groundbait.biteMultiplier
    : 1;
}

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

function getLayerScore(
  { layer }: IFishSpeciesConfig,
  { hookDepthM, groundDepthM }: IPlace,
): number {
  const aboveBottomM = Math.max(0, groundDepthM - hookDepthM);
  if (layer === 'open') {
    const { onBottom, fullM } = OPEN_WATER;
    const fullAtM = Math.max(0.01, Math.min(fullM, groundDepthM / 2));
    return onBottom + (1 - onBottom) * Math.min(1, aboveBottomM / fullAtM);
  }
  if (layer !== 'bottom' && layer !== 'nearBottom') return 1;
  const { near, far, rest } = BOTTOM_LAYERS[layer];
  const share = (aboveBottomM - near) / (far - near);
  return 1 - (1 - rest) * clamp01(share);
}

export function getPlaceScore(
  species: IFishSpeciesConfig,
  range: IDepthRange,
  place: IPlace,
): number {
  const score =
    getDepthScore(place.hookDepthM, range) * getLayerScore(species, place);
  return score < 0.1 ? 0 : score;
}

export function getBiteFactors(
  species: IFishSpeciesConfig,
  depthRange: IDepthRange,
  conditions: IBiteConditions,
): IBiteFactors {
  const { baitType, timeOfDay, weather } = conditions;

  return {
    depth: getPlaceScore(species, depthRange, conditions),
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

export const getBiteChance = (
  availability: number,
  { depth, bait, time, weather, groundbait, rig }: IBiteFactors,
): number => availability * depth * bait * time * weather * groundbait * rig;
