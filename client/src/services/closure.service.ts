import { $mainApi } from '@/http/axios';

/** Technical works, going on or planned. */
export interface IClosure {
  isClosed: boolean;
  startsAt: number;
  closesInMs: number;
  /** Only a promise: a moderator opens the game by hand. */
  endsAt: number | null;
  messageUk: string;
  messageEn: string;
}

export class ClosureService {
  static async getClosure(): Promise<IClosure | null> {
    const { data } = await $mainApi.get<{ closure: IClosure | null }>(
      '/closure',
      { showsOwnErrors: true },
    );
    return data.closure;
  }
}
