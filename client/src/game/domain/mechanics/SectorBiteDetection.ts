import type {
  TimeOfDayType,
  WeatherType,
  RigTypeType,
  BaitTypeType,
  IGroundbaitConfig,
} from '@/common/types';
import type { SectorSystem } from '@/game/engine/systems/SectorSystem';

import { LureFollower } from './LureFollower';
import { getGroundbaitMultiplier, getLureMultiplier } from './bite-factors';

import { FISH_SPECIES, BITE_DETECTION } from '@/common/configs/game';

interface ISectorBiteParams {
  sectorSystem: SectorSystem;
  follower: LureFollower | null;
  baitType: BaitTypeType;
  hookPixelX: number;
  hookPixelY: number;
  canvasWidth: number;
  canvasHeight: number;
  timeOfDay: TimeOfDayType;
  weather: WeatherType;
  deltaTime: number;
  hookDepthM: number;
  rigType?: RigTypeType;
  isMoving: boolean;
  isOnBottom: boolean;
  activeGroundbait: IGroundbaitConfig | null;
  getPreferredDepthRange: (speciesId: string) => { min: number; max: number };
  /** Seconds the bait has been lying in the water. */
  waitingSec?: number;
  /** The fish that has already touched the bait. */
  potentialBiterSpeciesId?: string | null;
}

interface ISectorBiteResult {
  biteSpeciesId: string | null;
  newFollower: LureFollower | null;
  progress: number;
  progressSpeciesId: string | null;
  /** Nobody here takes this bait at this depth: waiting is useless. */
  isSilent?: boolean;
}

interface ISpeciesChance {
  id: string;
  /** Chance per second. */
  chance: number;
}

const MIN_CHANCE = 0.001;

/** 1 inside the range the species likes, less the further from it. */
function getDepthScore(
  depthM: number,
  { min, max }: { min: number; max: number },
): number {
  if (depthM >= min && depthM <= max) return 1;
  const gap = Math.min(Math.abs(depthM - min), Math.abs(depthM - max));
  return Math.max(0, 1 - gap * BITE_DETECTION.verticalGapPenaltyFactor);
}

function getRigMultiplier(params: ISectorBiteParams): number {
  if (params.rigType === 'spinning')
    return BITE_DETECTION.spinningBiteMultiplier;
  if (params.rigType === 'feeder') return BITE_DETECTION.feederBiteMultiplier;
  return params.isOnBottom ? BITE_DETECTION.floatBottomBiteMultiplier : 1;
}

function getPatienceMultiplier(waitingSec: number): number {
  const { graceSec, gainPerSec, maxMultiplier } = BITE_DETECTION.patience;
  return Math.min(
    maxMultiplier,
    1 + Math.max(0, waitingSec - graceSec) * gainPerSec,
  );
}

/** Everyone who can take this bait here, with the chance to do it. */
function getCandidates(
  params: ISectorBiteParams,
  availabilityList: [string, number][],
): ISpeciesChance[] {
  const isSpinning = params.rigType === 'spinning';
  const rigMultiplier = getRigMultiplier(params);
  const candidates: ISpeciesChance[] = [];

  for (const [id, availability] of availabilityList) {
    const config = FISH_SPECIES[id];
    if (!config) continue;

    const depthScore = getDepthScore(
      params.hookDepthM,
      params.getPreferredDepthRange(id),
    );
    if (depthScore < 0.1) continue;

    const baitScore = isSpinning
      ? getLureMultiplier(config, params.baitType)
      : Number(config.preferredBaits.includes(params.baitType));

    const chance =
      availability *
      depthScore *
      baitScore *
      (config.activityByTimeOfDay[params.timeOfDay] ?? 0.5) *
      (config.activityByWeather[params.weather] ?? 1) *
      getGroundbaitMultiplier(config, params.activeGroundbait) *
      rigMultiplier;

    if (chance >= MIN_CHANCE) candidates.push({ id, chance });
  }
  return candidates;
}

const nothing = (follower: LureFollower | null = null): ISectorBiteResult => ({
  biteSpeciesId: null,
  newFollower: follower,
  progress: follower?.interest ?? 0,
  progressSpeciesId: follower?.speciesId ?? null,
});

const bite = (speciesId: string): ISectorBiteResult => ({
  biteSpeciesId: speciesId,
  newFollower: null,
  progress: 1,
  progressSpeciesId: speciesId,
});

const touch = (
  speciesId: string,
  base: number,
  range: number,
): ISectorBiteResult => ({
  biteSpeciesId: null,
  newFollower: null,
  progress: base + Math.random() * range,
  progressSpeciesId: speciesId,
});

const nibble = (speciesId: string): ISectorBiteResult =>
  touch(
    speciesId,
    BITE_DETECTION.nibbleProgressBase,
    BITE_DETECTION.nibbleProgressRange,
  );

export function detectSectorBite(params: ISectorBiteParams): ISectorBiteResult {
  const sector = params.sectorSystem.getSectorAt(
    params.hookPixelX / params.canvasWidth,
    params.hookPixelY / params.canvasHeight,
  );
  if (!sector) return nothing(params.follower);

  if (params.follower) {
    const { follower } = params;
    follower.update(params.deltaTime, params.isMoving);
    if (follower.state === 'attacking') return bite(follower.speciesId);
    return nothing(follower.state === 'lost' ? null : follower);
  }

  if (params.potentialBiterSpeciesId) {
    // The fish at the bait tries it again soon; others keep away from it.
    return Math.random() < BITE_DETECTION.followUpNibbleChance
      ? nibble(params.potentialBiterSpeciesId)
      : nothing();
  }

  const candidates = getCandidates(params, sector.availabilityList);

  if (params.rigType === 'spinning') {
    if (!params.isMoving) return nothing();

    for (const { id, chance } of candidates) {
      if (Math.random() >= chance * params.deltaTime) continue;
      return Math.random() < BITE_DETECTION.spinningImmediateBiteChance
        ? bite(id)
        : nothing(new LureFollower(id));
    }
    return nothing();
  }

  const total = candidates.reduce((sum, { chance }) => sum + chance, 0);
  if (total === 0) return { ...nothing(), isSilent: true };

  const actionChance =
    total * params.deltaTime * getPatienceMultiplier(params.waitingSec ?? 0);
  if (Math.random() >= actionChance) return nothing();

  let roll = Math.random() * total;
  const { id } =
    candidates.find(({ chance }) => (roll -= chance) <= 0) ?? candidates[0];

  const { nibbleMultiplier } = BITE_DETECTION;
  if (Math.random() < nibbleMultiplier / (nibbleMultiplier + 1)) {
    return nibble(id);
  }

  const isTooDeep =
    params.isOnBottom &&
    params.getPreferredDepthRange(id).max < params.hookDepthM - 1;
  const biteChance =
    BITE_DETECTION.directBiteChance *
    (isTooDeep ? BITE_DETECTION.outOfRangeBottomPenalty : 1);

  return Math.random() < biteChance
    ? bite(id)
    : touch(
        id,
        BITE_DETECTION.altProgressBase,
        BITE_DETECTION.altProgressRange,
      );
}
