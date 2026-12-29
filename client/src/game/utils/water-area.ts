import type { ILakeConfig } from '@/common/types';

import { clamp01 } from '@/common/utils/math.util';

import type { DepthSystem } from '../engine/systems/DepthSystem';

export interface IWaterArea {
  minY: number;
  maxY: number;
}

export function getWaterArea({
  allowedCastArea,
  environment,
}: Pick<ILakeConfig, 'allowedCastArea' | 'environment'>): IWaterArea {
  if (allowedCastArea.type !== 'polygon' || !allowedCastArea.points) {
    return { minY: environment.waterBoundaryY, maxY: 1 };
  }
  const ys = allowedCastArea.points.map(({ y }) => y);
  return { minY: Math.min(...ys), maxY: Math.max(...ys) };
}

export const getDepthInArea = (
  depthSystem: DepthSystem,
  { minY, maxY }: IWaterArea,
  nx: number,
  ny: number,
): number =>
  depthSystem.getDepthAt(
    clamp01(nx),
    clamp01((ny - minY) / (maxY - minY || 0.001)),
  );
