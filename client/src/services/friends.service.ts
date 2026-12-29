import type {
  FriendActionType,
  FriendsOnlineType,
  IDirectMessage,
  IFriend,
  IFriendLists,
  ILakeStatMetadata,
} from '@/common/types';

import { $mainApi } from '@/http/axios';
import { getChatSocket } from './socket.service';

const ANSWER_TIMEOUT_MS = 5000;

const ask = <T>(event: string, payload: object = {}): Promise<T> =>
  getChatSocket().timeout(ANSWER_TIMEOUT_MS).emitWithAck(event, payload);

export class FriendsService {
  /** Asked for in the background, so the page itself tells about a failure. */
  static async getAll(): Promise<IFriendLists> {
    const { data } = await $mainApi.get<IFriendLists>('/friends', {
      showsOwnErrors: true,
    });
    return data;
  }

  static async search(query: string): Promise<IFriend[]> {
    const { data } = await $mainApi.get<IFriend[]>('/friends/search', {
      params: { query },
      showsOwnErrors: true,
    });
    return data;
  }

  static async getStats(friendId: string): Promise<ILakeStatMetadata[]> {
    const { data } = await $mainApi.get<ILakeStatMetadata[]>(
      `/friends/${friendId}/stats`,
      { showsOwnErrors: true },
    );
    return data;
  }

  static async change(
    action: FriendActionType,
    userId: string,
  ): Promise<IFriendLists> {
    const { data } = await $mainApi.post<IFriendLists>(`/friends/${action}`, {
      userId,
    });
    return data;
  }

  /** So that the other player sees the change at once. */
  static notify(friendId: string): void {
    const socket = getChatSocket();
    if (socket.connected) socket.emit('friends:notify', { friendId });
  }

  static getOnline(): Promise<FriendsOnlineType> {
    return ask('chat:friends_online');
  }

  static getUnread(): Promise<Record<string, number>> {
    return ask('dm:unread');
  }

  static getMessages(friendId: string): Promise<IDirectMessage[]> {
    return ask('dm:history', { friendId });
  }

  static async sendMessage(friendId: string, text: string): Promise<boolean> {
    if (!getChatSocket().connected) return false;
    try {
      const { ok } = await ask<{ ok: boolean }>('dm:send', { friendId, text });
      return ok;
    } catch {
      return false;
    }
  }

  static markRead(friendId: string): void {
    getChatSocket().emit('dm:read', { friendId });
  }
}
