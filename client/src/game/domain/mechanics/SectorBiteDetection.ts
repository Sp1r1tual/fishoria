import type { IRetrieveStyle, RetrieveSpeedType } from '@/common/types';
import type { SectorSystem } from '@/game/engine/systems/SectorSystem';

import {
  getRetrieveStyles,
  getStyleFit,
  LureFollower,
  type LostInterestType,
} from './LureFollower';
import {
  getBiteChance,
  getBiteFactors,
  getLureType,
  getPlaceScore,
  type IBiteConditions,
} from './bite-factors';

import {
  FISH_SPECIES,
  BITE_DETECTION,
  LURE_FOLLOW,
} from '@/common/configs/game';

interface ISectorBiteParams extends IBiteConditions {
  sectorSystem: SectorSystem;
  follower: LureFollower | null;
  hookPixelX: number;
  hookPixelY: number;
  canvasWidth: number;
  canvasHeight: number;
  deltaTime: number;
  isMoving: boolean;
  /** The lure sinks or floats up while the reel stands. */
  isDrifting?: boolean;
  isTwitching?: boolean;
  retrieveSpeed?: RetrieveSpeedType;
  getPreferredDepthRange: (speciesId: string) => { min: number; max: number };
  waitingSec?: number;
  potentialBiterSpeciesId?: string | null;
}

interface ISectorBiteResult {
  biteSpeciesId: string | null;
  newFollower: LureFollower | null;
  progress: number;
  progressSpeciesId: string | null;
  isSilent?: boolean;
  lostReason?: LostInterestType | null;
}

interface ISpeciesChance {
  id: string;
  chance: number;
}

const MIN_CHANCE = 0.001;

function getPatienceMultiplier(waitingSec: number): number {
  const { graceSec, gainPerSec, maxMultiplier } = BITE_DETECTION.patience;
  return Math.min(
    maxMultiplier,
    1 + Math.max(0, waitingSec - graceSec) * gainPerSec,
  );
}

function getCandidates(
  params: ISectorBiteParams,
  availabilityList: [string, number][],
): ISpeciesChance[] {
  const candidates: ISpeciesChance[] = [];

  for (const [id, availability] of availabilityList) {
    const config = FISH_SPECIES[id];
    if (!config) continue;

    const chance = getBiteChance(
      availability,
      getBiteFactors(config, params.getPreferredDepthRange(id), params),
    );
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

function followLure(
  follower: LureFollower,
  params: ISectorBiteParams,
): ISectorBiteResult {
  const { speciesId } = follower;
  follower.update({
    deltaTime: params.deltaTime,
    isMoving: params.isMoving,
    speed: params.retrieveSpeed ?? 'normal',
    lureType: getLureType(params.baitType),
    isOnBottom: params.isOnBottom,
    isInReach:
      getPlaceScore(
        FISH_SPECIES[speciesId],
        params.getPreferredDepthRange(speciesId),
        params,
      ) > 0,
  });
  if (follower.state === 'attacking') return bite(speciesId);
  if (follower.state === 'lost') {
    return { ...nothing(), lostReason: follower.lostReason };
  }
  return nothing(follower);
}

/** How readily fish of this taste come to the lure as it moves now. */
function getAppeal(style: IRetrieveStyle, params: ISectorBiteParams): number {
  const { isMoving, isOnBottom, isTwitching } = params;
  if (style.rhythm === 'twitch' && !isTwitching) return 0;
  if (style.rhythm === 'drag' && !(isMoving && isOnBottom)) return 0;

  const { contact } = LURE_FOLLOW.rhythms[style.rhythm];
  const fit = isMoving
    ? getStyleFit(
        style,
        params.retrieveSpeed ?? 'normal',
        getLureType(params.baitType),
      )
    : 1;
  return contact[isMoving ? 'move' : 'pause'] * fit * (style.share ?? 1);
}

/** Predators notice a lure both on a pull and while it sinks in a pause. */
function meetLure(
  candidates: ISpeciesChance[],
  params: ISectorBiteParams,
): ISectorBiteResult {
  const { isMoving, isDrifting, deltaTime } = params;
  if (candidates.length === 0) return { ...nothing(), isSilent: true };
  if (!isMoving && !isDrifting) return nothing();

  for (const { id, chance } of candidates) {
    const appeal = Math.max(
      ...getRetrieveStyles(id).map((style) => getAppeal(style, params)),
    );
    if (Math.random() >= chance * appeal * deltaTime) continue;

    const { base, aggression } = LURE_FOLLOW.strikeAtOnce;
    const atOnce = base + aggression * FISH_SPECIES[id].behavior.aggression;
    return Math.random() < atOnce ? bite(id) : nothing(new LureFollower(id));
  }
  return nothing();
}

export function detectSectorBite(params: ISectorBiteParams): ISectorBiteResult {
  const sector = params.sectorSystem.getSectorAt(
    params.hookPixelX / params.canvasWidth,
    params.hookPixelY / params.canvasHeight,
  );
  if (!sector) return nothing(params.follower);

  if (params.follower) return followLure(params.follower, params);

  if (params.potentialBiterSpeciesId) {
    return Math.random() < BITE_DETECTION.followUpNibbleChance
      ? nibble(params.potentialBiterSpeciesId)
      : nothing();
  }

  const candidates = getCandidates(params, sector.availabilityList);

  if (params.rigType === 'spinning') return meetLure(candidates, params);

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
