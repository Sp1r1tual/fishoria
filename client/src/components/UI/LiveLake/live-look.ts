import type { ILakeViewLook } from '@/game/engine/LakeView';

import { isMotionReduced } from '@/common/utils/a11y.util';

const ASPECT = 1.5;
const MAX_DENSITY = 1.5;
const MAX_WIDTH = 1700;

export const SMALL_LOOK: ILakeViewLook = {
  width: 720,
  height: 480,
  maxFps: 40,
  rainScale: 1.6,
};

export const canBeAlive = (): boolean => {
  const { deviceMemory = 8 } = navigator as { deviceMemory?: number };
  return (
    !isMotionReduced() && deviceMemory > 2 && navigator.hardwareConcurrency > 2
  );
};

export const getLook = (
  place: HTMLElement,
  maxWidth = MAX_WIDTH,
): ILakeViewLook => {
  const shown = Math.max(place.clientWidth, place.clientHeight * ASPECT, 1);
  const density = Math.min(window.devicePixelRatio || 1, MAX_DENSITY);
  const width = Math.round(Math.min(shown * density, maxWidth));
  const scale = Math.max(1, width / shown);
  return {
    width,
    height: Math.round(width / ASPECT),
    maxFps: 50,
    rainScale: scale,
  };
};
