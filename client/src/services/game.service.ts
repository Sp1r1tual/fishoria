import type {
  IPlayerProfile,
  ICatchFishPayload,
  IBreakGearPayload,
  IWorld,
} from '@/common/types';

import { $mainApi } from '@/http/axios';

export class GameService {
  static async getWorld(): Promise<IWorld> {
    const { data } = await $mainApi.get<IWorld>('/game/world', {
      showsOwnErrors: true,
    });
    return data;
  }

  static async catchFish(payload: ICatchFishPayload): Promise<IPlayerProfile> {
    const { data } = await $mainApi.post<IPlayerProfile>(
      '/game/catch',
      payload,
    );
    return data;
  }

  static async breakGear(payload: IBreakGearPayload): Promise<IPlayerProfile> {
    const { data } = await $mainApi.post<IPlayerProfile>(
      '/game/break',
      payload,
    );
    return data;
  }
}
