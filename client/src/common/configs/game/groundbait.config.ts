import type { IGroundbaitConfig } from '../../types';

import vanillinIcon from '@/assets/ui/vanillin_mix.webp';
import peasIcon from '@/assets/ui/crushed_peas.webp';
import bloodIcon from '@/assets/ui/dried_blood.webp';

/** How long a thrown portion works, in game hours (12 real minutes). */
export const GROUNDBAIT_DURATION_HOURS = 4;

/** Who takes which mix is set by `preferredGroundbait` in fish.config.ts. */
export const GROUNDBAITS: Record<string, IGroundbaitConfig> = {
  vanillin: {
    id: 'vanillin',
    name: 'Vanillin Mix',
    description:
      'Sweet aroma that quickly attracts small schooling fish like roach and crucian.',
    price: 30,
    icon: vanillinIcon,
    biteMultiplier: 1.8,
  },

  peas: {
    id: 'peas',
    name: 'Crushed Peas',
    description:
      'Heavy mix that stays on the bottom. Excellent for carp and grass carp.',
    price: 65,
    icon: peasIcon,
    biteMultiplier: 1.7,
  },

  dried_blood: {
    id: 'dried_blood',
    name: 'Dried Blood',
    description:
      'Strong trailing scent. Drives predators like perch, pike, and catfish crazy.',
    price: 100,
    icon: bloodIcon,
    biteMultiplier: 1.6,
  },
};

export const GROUNDBAIT_IDS = Object.keys(GROUNDBAITS);
