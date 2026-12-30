import type { IBaitConfig } from '../../types';

import wormIcon from '@/assets/ui/worm.webp';
import maggotIcon from '@/assets/ui/maggot.webp';
import breadIcon from '@/assets/ui/bread.webp';
import cornIcon from '@/assets/ui/corn.webp';
import doughIcon from '@/assets/ui/dough.webp';
import liveBaitIcon from '@/assets/ui/live_bait.webp';

export const BAITS: Record<string, IBaitConfig> = {
  bread: {
    id: 'bread',
    price: 1,
    icon: breadIcon,
  },
  worm: {
    id: 'worm',
    price: 2,
    icon: wormIcon,
  },
  maggot: {
    id: 'maggot',
    price: 2,
    icon: maggotIcon,
  },
  dough: {
    id: 'dough',
    price: 2,
    icon: doughIcon,
  },
  corn: {
    id: 'corn',
    price: 5,
    icon: cornIcon,
  },
  live_bait: {
    id: 'live_bait',
    price: 6,
    icon: liveBaitIcon,
  },
};
