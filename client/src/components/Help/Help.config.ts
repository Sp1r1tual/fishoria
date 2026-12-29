import { BAITS, FISH_SPECIES, GROUNDBAITS, LAKES } from '@/common/configs/game';

import biteIcon from '@/assets/ui/bite_event.webp';
import boatIcon from '@/assets/ui/boat.webp';
import clockIcon from '@/assets/ui/clock.svg';
import coinIcon from '@/assets/ui/coin.webp';
import depthIcon from '@/assets/ui/depth.webp';
import equipmentIcon from '@/assets/ui/equipment.webp';
import friendsIcon from '@/assets/ui/profile_03.webp';
import guideIcon from '@/assets/ui/guide.webp';
import reelIcon from '@/assets/ui/reel.webp';
import repairIcon from '@/assets/ui/repair_kit.webp';
import tensionIcon from '@/assets/ui/tension_event.webp';
import vanillinIcon from '@/assets/ui/vanillin_mix.webp';
import wobblerIcon from '@/assets/ui/wobbler_lure.webp';

const fish = (id: string) => FISH_SPECIES[id]?.imageUrl;
const lake = (id: string) =>
  LAKES.find((l) => l.id === id)?.timeOfDayConfig.day.thumbnailUrl;

/**
 * The pictures of the topics and of their questions, in the order of
 * `help.sections` in the translations. A question without one is fine.
 */
export const HELP_TOPICS: {
  icon: string;
  pictures?: (string | undefined)[];
}[] = [
  { icon: clockIcon },
  {
    icon: boatIcon,
    pictures: [
      lake('forest_lake'),
      lake('fish_farm'),
      lake('pasture_canal'),
      lake('city_lake'),
      lake('mountain_river'),
      lake('black_sea'),
    ],
  },
  { icon: depthIcon },
  {
    icon: wobblerIcon,
    pictures: [
      equipmentIcon,
      tensionIcon,
      reelIcon,
      biteIcon,
      wobblerIcon,
      fish('pike'),
    ],
  },
  {
    icon: guideIcon,
    pictures: [
      'perch',
      'pike',
      'carp',
      'zander',
      'catfish',
      'ruffe',
      'grass_carp',
      'asp',
      'bream',
      'eel',
    ].map(fish),
  },
  {
    icon: vanillinIcon,
    pictures: [
      BAITS.corn.icon,
      GROUNDBAITS.vanillin.icon,
      GROUNDBAITS.peas.icon,
      GROUNDBAITS.dried_blood.icon,
    ],
  },
  { icon: coinIcon, pictures: [repairIcon, equipmentIcon, coinIcon] },
  { icon: friendsIcon },
];
