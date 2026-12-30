import type { TFunction } from 'i18next';

import keepnetIcon from '@/assets/ui/keepnet.webp';
import equipmentIcon from '@/assets/ui/equipment.webp';
import shopIcon from '@/assets/ui/shop.webp';
import settingsIcon from '@/assets/ui/settings.webp';
import statisticsIcon from '@/assets/ui/statistics.webp';
import homeIcon from '@/assets/ui/home.webp';
import newsIcon from '@/assets/ui/news.webp';
import questsIcon from '@/assets/ui/quests.webp';
import helpIcon from '@/assets/ui/help.webp';
import achievementsIcon from '@/assets/ui/achievements.webp';

interface IMenuAction {
  id: string;
  icon: string;
  label: string;
  path: string;
  /** On a wide screen it has a place of its own. */
  isMobileOnly?: boolean;
}

/** What is used in every trip, then the aims, then all the rest. */
export const getMenuActions = (t: TFunction): IMenuAction[] => [
  {
    id: 'btn-inventory',
    icon: keepnetIcon,
    label: t('mainMenu.keepnet'),
    path: '/keepnet',
  },
  {
    id: 'btn-gear',
    icon: equipmentIcon,
    label: t('mainMenu.equipment'),
    path: '/equipment',
  },
  {
    id: 'btn-shop',
    icon: shopIcon,
    label: t('mainMenu.shop'),
    path: '/marketplace',
  },
  {
    id: 'btn-quests',
    icon: questsIcon,
    label: t('mainMenu.quests'),
    path: '/quests',
  },
  {
    id: 'btn-stats',
    icon: statisticsIcon,
    label: t('mainMenu.statistics'),
    path: '/statistics',
  },
  {
    id: 'btn-achievements',
    icon: achievementsIcon,
    label: t('mainMenu.achievements'),
    path: '/achievements',
  },
  {
    id: 'btn-home',
    icon: homeIcon,
    label: t('mainMenu.home'),
    path: '/base',
  },
  {
    id: 'btn-news',
    icon: newsIcon,
    label: t('mainMenu.news'),
    path: '/news',
    isMobileOnly: true,
  },
  {
    id: 'btn-help',
    icon: helpIcon,
    label: t('mainMenu.help'),
    path: '/help',
  },
  {
    id: 'btn-settings',
    icon: settingsIcon,
    label: t('mainMenu.settings'),
    path: '/settings',
  },
];
