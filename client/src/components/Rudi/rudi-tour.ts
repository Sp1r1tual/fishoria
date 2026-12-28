import type { ScreenType } from '@/common/types';

import type { LessonType } from './rudi-progress';
import type { IBox } from './rudi-place';

export type PlaceType =
  'menu' | 'lakeSelect' | 'lake' | 'keepnet' | 'shop' | 'gear';

export type TourLineType =
  | 'toLake'
  | 'chooseLake'
  | 'lockedLake'
  | 'toKeepnet'
  | 'sell'
  | 'afterSale'
  | 'toShop'
  | 'buyBait'
  | 'afterShop'
  | 'toGear'
  | 'gear'
  | 'bye';

export interface ITourStep {
  line: TourLineType;
  /** What he points at. */
  target?: string;
  /** He goes on only when the player says so: there is nothing to press. */
  answer?: 'understood' | 'thanks';
  /** Instead of this step while its button cannot be pressed. */
  ifDisabled?: ITourStep;
}

const FIRST_LAKE = '#lake-forest_lake';

const BYE: ITourStep = { line: 'bye', answer: 'thanks' };

/** At a lake `RudiCoach` speaks. Where there is no step, he waits elsewhere. */
const TOUR: Record<LessonType, Partial<Record<PlaceType, ITourStep>>> = {
  fish: {
    menu: { line: 'toLake', target: '#btn-start-fishing' },
    lakeSelect: {
      line: 'chooseLake',
      target: '#btn-go-to-lake',
      ifDisabled: { line: 'lockedLake', target: FIRST_LAKE },
    },
  },
  sell: {
    menu: { line: 'toKeepnet', target: '#btn-inventory' },
    keepnet: { line: 'sell', target: '#sell-all-btn' },
  },
  buy: {
    menu: { line: 'toShop', target: '#btn-shop' },
    keepnet: { line: 'afterSale', target: '#btn-back' },
    shop: { line: 'buyBait', target: '#btn-buy-worm' },
  },
  gear: {
    menu: { line: 'toGear', target: '#btn-gear' },
    shop: { line: 'afterShop', target: '#btn-back' },
    gear: { line: 'gear', target: '#gear-summary', answer: 'understood' },
  },
  bye: { menu: BYE, keepnet: BYE, shop: BYE, gear: BYE },
};

export const getTourStep = (lesson: LessonType, place: PlaceType | null) =>
  place ? TOUR[lesson][place] : undefined;

const SCREENS: Partial<Record<ScreenType, PlaceType>> = {
  mainMenu: 'menu',
  lakeSelect: 'lakeSelect',
  game: 'lake',
  inventory: 'keepnet',
  gear: 'gear',
};
const PAGES: Record<string, PlaceType> = {
  '/keepnet': 'keepnet',
  '/marketplace': 'shop',
  '/equipment': 'gear',
};

export const getPlace = (
  pathname: string,
  screen: ScreenType,
): PlaceType | null =>
  (pathname === '/' ? SCREENS[screen] : PAGES[pathname]) ?? null;

const CORNERS = ['bottomRight', 'bottomLeft', 'topRight', 'topLeft'] as const;
export type CornerType = (typeof CORNERS)[number];

interface ICornerView {
  /** How big he is with his words. */
  size: { width: number; height: number };
  screen: { width: number; height: number };
  /** What takes the bottom of the screen: the bar about cookies. */
  bottomBar: number;
  target: IBox;
}

/** From the edges of the screen, the same as in the styles of `.guide`. */
const EDGE = 12;
/** The ring round the target must be seen too. */
const ROOM = 10;

const getOverlap = (
  corner: CornerType,
  { size, screen, bottomBar, target }: ICornerView,
) => {
  const left = corner.endsWith('Left')
    ? EDGE
    : screen.width - EDGE - size.width;
  const top = corner.startsWith('top')
    ? EDGE
    : screen.height - bottomBar - EDGE - size.height;
  const width =
    Math.min(left + size.width, target.right + ROOM) -
    Math.max(left, target.left - ROOM);
  const height =
    Math.min(top + size.height, target.bottom + ROOM) -
    Math.max(top, target.top - ROOM);
  return Math.max(0, width) * Math.max(0, height);
};

/** Stays where he is, unless he covers what he points at. */
export const chooseCorner = (
  current: CornerType,
  view: ICornerView,
): CornerType =>
  [current, ...CORNERS].reduce((best, corner) =>
    getOverlap(corner, view) < getOverlap(best, view) ? corner : best,
  );
