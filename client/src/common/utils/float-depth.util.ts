import type { ILakeConfig } from '../types';

const STEP_CM = 10;

/**
 * Where to set the float on a new lake: the depth that suits most of its
 * fish. At one depth for all lakes nobody would bite in the deep ones.
 */
export function getDefaultFloatDepthCm(
  lake: Pick<ILakeConfig, 'fishSpawns' | 'depthMap'>,
): number {
  let bestCm = 100;
  let bestChance = 0;

  for (let cm = STEP_CM; cm <= lake.depthMap.maxDepth * 100; cm += STEP_CM) {
    const depthM = cm / 100;
    const chance = (lake.fishSpawns.species ?? [])
      .filter(
        ({ preferredDepthRange: { min, max } }) =>
          depthM >= min && depthM <= max,
      )
      .reduce((sum, { baseCatchChance }) => sum + (baseCatchChance ?? 0), 0);

    if (chance > bestChance + 1e-6) {
      bestChance = chance;
      bestCm = cm;
    }
  }
  return bestCm;
}
