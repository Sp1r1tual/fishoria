import type {
  IPlayerProfile,
  IPublicPlayerProfile,
} from '@/common/types/player.types';

import { $mainApi } from '@/http/axios';

export class PlayerService {
  static async getProfile(lang?: string): Promise<IPlayerProfile> {
    const { data } = await $mainApi.get<IPlayerProfile>('/player/profile', {
      params: lang ? { lang } : {},
    });
    return data;
  }

  static async getOtherProfile(userId: string) {
    const { data } = await $mainApi.get<IPublicPlayerProfile>(
      `/player/profile/${userId}`,
    );
    return data;
  }

  static async updateProfile(payload: { username?: string; avatar?: string }) {
    const { data } = await $mainApi.post('/player/update', payload);
    return data;
  }

  static async addMoney(payload: { amount: number; targetUserId?: string }) {
    const { data } = await $mainApi.post('/player/add-money', payload);
    return data;
  }

  static async resetProfile() {
    const { data } = await $mainApi.post('/player/reset');
    return data;
  }

  static async updateLanguage(language: string) {
    const { data } = await $mainApi.post('/player/language', { language });
    return data;
  }
}
