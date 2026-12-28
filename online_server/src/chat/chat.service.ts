import { Injectable, Logger, OnModuleInit } from '@nestjs/common';

import { PrismaService } from '../common/prisma/prisma.service';
import { RedisService } from '../common/redis/redis.service';
import { Cooldown } from '../common/utils/cooldown';

import type {
  IChatMessage,
  IChatUser,
  ISendMessagePayload,
  ICatchEventPayload,
  IChatRoomState,
} from './types/chat.types';

const MAX_HISTORY = 50;
const MESSAGE_MAX_LENGTH = 100;
const MESSAGE_COOLDOWN_MS = 2000;

const redisKeys = {
  history: (lakeId: string, type: 'chat' | 'system') =>
    `chat:lake:${lakeId}:history:${type}`,
  online: (lakeId: string) => `chat:lake:${lakeId}:online`,
  readPointers: (userId: string) => `chat:user:${userId}:read_pointers`,
};

@Injectable()
export class ChatService implements OnModuleInit {
  private readonly logger = new Logger(ChatService.name);
  private readonly messageCooldown = new Cooldown(MESSAGE_COOLDOWN_MS);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async onModuleInit() {
    try {
      const keys = await this.redis.keys('chat:lake:*:online');
      if (keys.length > 0) {
        await this.redis.del(...keys);
        this.logger.log(
          `Cleared ${keys.length} online lake state(s) on startup`,
        );
      }
    } catch (e) {
      this.logger.error('Failed to clear online states on startup', e);
    }
  }

  async getUser(userId: string): Promise<IChatUser | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { profile: { select: { level: true } } },
    });

    if (!user || !user.username) return null;

    return {
      id: user.id,
      username: user.username,
      avatar: user.avatar,
      role: user.role as IChatUser['role'],
      level: user.profile?.level ?? 1,
    };
  }

  async createChatMessage(
    chatUser: IChatUser,
    lakeId: string,
    payload: ISendMessagePayload,
  ): Promise<IChatMessage | null> {
    const text = payload.text.trim().slice(0, MESSAGE_MAX_LENGTH);
    if (!text) return null;

    const now = Date.now();
    if (!this.messageCooldown.tryUse(chatUser.id, now)) return null;

    const message: IChatMessage = {
      id: `msg_${now}_${chatUser.id.slice(0, 8)}`,
      type: 'chat',
      user: chatUser.username,
      userId: chatUser.id,
      isModerator: chatUser.role === 'MODERATOR',
      text,
      lakeId,
      timestamp: new Date().toISOString(),
    };

    await this.saveToHistory(lakeId, message);
    await this.markAsRead(lakeId, chatUser.id, message.id, 'chat');
    return message;
  }

  createCatchEvent(
    chatUser: IChatUser,
    payload: ICatchEventPayload,
  ): IChatMessage {
    const message: IChatMessage = {
      id: `catch_${Date.now()}_${chatUser.id.slice(0, 8)}`,
      type: 'system',
      user: chatUser.username,
      userId: chatUser.id,
      isModerator: chatUser.role === 'MODERATOR',
      fishId: payload.fishId,
      fish: payload.speciesName,
      weight: `${payload.weight.toFixed(3)} кг`,
      lakeId: payload.lakeId,
      lakeName: payload.lakeName,
      method: payload.method,
      timestamp: new Date().toISOString(),
    };

    // Not awaited: the event goes out at once. The promise still needs a
    // catch, because an unhandled rejection stops the whole process.
    void this.saveToHistory(payload.lakeId, message)
      .then(() =>
        this.markAsRead(payload.lakeId, chatUser.id, message.id, 'system'),
      )
      .catch((error) =>
        this.logger.warn('Failed to store a catch event', error),
      );
    return message;
  }

  async addOnlineUser(lakeId: string, chatUser: IChatUser): Promise<void> {
    await this.redis.attempt<unknown>(
      () =>
        this.redis.hset(redisKeys.online(lakeId), {
          [chatUser.id]: JSON.stringify(chatUser),
        }),
      () => null,
    );
  }

  async removeOnlineUser(lakeId: string, userId: string): Promise<void> {
    await this.redis.attempt<unknown>(
      () => this.redis.hdel(redisKeys.online(lakeId), userId),
      () => null,
    );
  }

  async getLakeRoomState(lakeId: string): Promise<IChatRoomState> {
    const raw = await this.redis.attempt(
      () =>
        this.redis.hgetall<Record<string, string>>(redisKeys.online(lakeId)),
      () => null,
    );

    const users: IChatUser[] = raw
      ? Object.values(raw).map((val) =>
          typeof val === 'string' ? JSON.parse(val) : val,
        )
      : [];

    return { lakeId, onlineCount: users.length, users };
  }

  async getHistory(
    lakeId: string,
  ): Promise<{ messages: IChatMessage[]; events: IChatMessage[] }> {
    const read = (type: 'chat' | 'system') =>
      this.redis.attempt(
        () =>
          this.redis.lrange<string>(
            redisKeys.history(lakeId, type),
            0,
            MAX_HISTORY - 1,
          ),
        () => [],
      );
    const [messagesRaw, eventsRaw] = await Promise.all([
      read('chat'),
      read('system'),
    ]);

    const messages = (messagesRaw || []).map((item) =>
      typeof item === 'string' ? JSON.parse(item) : item,
    );
    const events = (eventsRaw || []).map((item) =>
      typeof item === 'string' ? JSON.parse(item) : item,
    );

    return { messages, events };
  }

  async getAllLakesOnlineCount(): Promise<Record<string, number>> {
    return this.redis.attempt<Record<string, number>>(
      async () => {
        const keys = await this.redis.keys('chat:lake:*:online');
        const counts: Record<string, number> = {};
        await Promise.all(
          keys.map(async (key) => {
            const lakeId = key.split(':')[2];
            if (lakeId) counts[lakeId] = await this.redis.hlen(key);
          }),
        );
        return counts;
      },
      () => ({}),
    );
  }

  async getLastReadPointers(
    lakeId: string,
    userId: string,
  ): Promise<Record<string, string>> {
    const chatField = `${lakeId}:chat`;
    const systemField = `${lakeId}:system`;

    const values = await this.redis.attempt(
      () =>
        this.redis.hmget<Record<string, string>>(
          redisKeys.readPointers(userId),
          chatField,
          systemField,
        ),
      () => null,
    );

    if (!values) {
      return { chat: '', system: '' };
    }

    return {
      chat: values[chatField] || '',
      system: values[systemField] || '',
    };
  }

  async markAsRead(
    lakeId: string,
    userId: string,
    messageId: string,
    type: 'chat' | 'system',
  ): Promise<void> {
    await this.redis.attempt<unknown>(
      () =>
        this.redis.hset(redisKeys.readPointers(userId), {
          [`${lakeId}:${type}`]: messageId,
        }),
      () => null,
    );
  }

  async deleteMessage(
    lakeId: string,
    messageId: string,
    { id: userId, role }: IChatUser,
  ): Promise<boolean> {
    const isModerator = role === 'MODERATOR';
    const isCatch = isModerator && messageId.startsWith('catch_');
    try {
      const key = redisKeys.history(lakeId, isCatch ? 'system' : 'chat');
      const raw = await this.redis.lrange<string>(key, 0, MAX_HISTORY - 1);
      if (!raw || raw.length === 0) return false;

      let targetItem: string | null = null;
      for (const item of raw) {
        const msg = typeof item === 'string' ? JSON.parse(item) : item;
        if (msg.id !== messageId) continue;
        if (isModerator || msg.userId === userId) {
          targetItem = typeof item === 'string' ? item : JSON.stringify(item);
          break;
        }
      }

      if (!targetItem) return false;

      await this.redis.lrem(key, 1, targetItem);
      return true;
    } catch (error) {
      this.logger.error('Failed to delete message', error);
      return false;
    }
  }

  private async saveToHistory(
    lakeId: string,
    message: IChatMessage,
  ): Promise<void> {
    const type = message.type === 'system' ? 'system' : 'chat';
    const key = redisKeys.history(lakeId, type);
    await this.redis.attempt<unknown>(
      async () => {
        await this.redis.lpush(key, JSON.stringify(message));
        await this.redis.ltrim(key, 0, MAX_HISTORY - 1);
      },
      () => null,
    );
  }
}
