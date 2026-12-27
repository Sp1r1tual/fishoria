import { preload } from 'react-dom';

import { LAKES } from '@/common/configs/game';
import type { ILakeConfig } from '@/common/types';

import large from '@/assets/landing/hero_day_large.webp';
import mobile from '@/assets/landing/hero_day_mobile.webp';
import wide from '@/assets/landing/hero_day.webp';

export const MOBILE_VIEW = '(max-aspect-ratio: 3/4)';

export const SHORE_VIEW = {
  mobile,
  wide,
  srcSet: `${wide} 2048w, ${large} 2624w`,
  sizes: 'max(100vw, 151vh)',
};

const river = LAKES.find(({ id }) => id === 'mountain_river') ?? LAKES[0];

/** The same water in the engine, over the picture that is loaded already. */
export const SHORE_LAKE: ILakeConfig = {
  ...river,
  timeOfDayConfig: {
    ...river.timeOfDayConfig,
    day: { ...river.timeOfDayConfig.day, bgImageUrl: wide },
  },
};

/** Together with the code of the page: found in its markup, it would be late. */
export const preloadShore = () => {
  const { srcSet, sizes } = SHORE_VIEW;
  const isMobile = window.matchMedia(MOBILE_VIEW).matches;
  preload(isMobile ? mobile : wide, {
    as: 'image',
    fetchPriority: 'high',
    ...(!isMobile && { imageSrcSet: srcSet, imageSizes: sizes }),
  });
};
