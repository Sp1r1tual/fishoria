import type { CatchResultType, IFishCatch } from '@/common/types';

import { CATCH_RESULT } from '@/common/configs/game';

import type { Fish } from '../fish/Fish';

type CatchPlaceType = Pick<
  IFishCatch,
  'baitUsed' | 'method' | 'lakeId' | 'lakeName'
>;

export function generateCatch(
  { config, weight, isTrash }: Pick<Fish, 'config' | 'weight' | 'isTrash'>,
  place: CatchPlaceType,
): CatchResultType {
  if (isTrash) {
    const { trashItems } = CATCH_RESULT;
    const name = trashItems[Math.floor(Math.random() * trashItems.length)];
    return { type: 'trash', name, weight: 0, length: 0, ...place };
  }

  const length = Math.max(
    CATCH_RESULT.minLength,
    weight * CATCH_RESULT.lengthPerKg +
      Math.random() * CATCH_RESULT.lengthJitter,
  );
  return { type: 'fish', species: config, weight, length, ...place };
}
