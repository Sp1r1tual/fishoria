import type { IGroundbaitConfig } from '../../types';

import vanillinIcon from '@/assets/ui/vanillin_mix.webp';
import peasIcon from '@/assets/ui/crushed_peas.webp';
import bloodIcon from '@/assets/ui/dried_blood.webp';

/** 16 real minutes: the help tells so. */
export const GROUNDBAIT_DURATION_HOURS = 8;

export const GROUNDBAITS: Record<string, IGroundbaitConfig> = {
  vanillin: {
    id: 'vanillin',
    price: 15,
    icon: vanillinIcon,
    biteMultiplier: 1.8,
  },

  peas: {
    id: 'peas',
    price: 50,
    icon: peasIcon,
    biteMultiplier: 1.7,
  },

  dried_blood: {
    id: 'dried_blood',
    price: 60,
    icon: bloodIcon,
    biteMultiplier: 1.5,
  },
};

export const GROUNDBAIT_IDS = Object.keys(GROUNDBAITS);
