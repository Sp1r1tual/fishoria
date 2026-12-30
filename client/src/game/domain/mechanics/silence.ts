import type { BaitTypeType, RigTypeType, SceneHintType } from '@/common/types';

import { FISH_SPECIES } from '@/common/configs/game';

import { getLureMultiplier } from './bite-factors';

interface ISilence {
  bait: BaitTypeType;
  rigType?: RigTypeType;
  /** All the fish of the lake. */
  residents: string[];
  /** Those that come to the place of the rig. */
  nearby: string[];
}

/** What to change, when nobody has touched the bait for long. */
export function explainSilence({
  bait,
  rigType,
  residents,
  nearby,
}: ISilence): SceneHintType {
  const isSpinning = rigType === 'spinning';
  const takesBait = (speciesId: string) => {
    const species = FISH_SPECIES[speciesId];
    if (!species) return false;
    return isSpinning
      ? getLureMultiplier(species, bait) > 0
      : species.preferredBaits.includes(bait);
  };

  if (!residents.some(takesBait)) return 'bait';
  if (rigType === 'feeder' || !nearby.some(takesBait)) return 'place';
  return isSpinning ? 'lureDepth' : 'depth';
}
