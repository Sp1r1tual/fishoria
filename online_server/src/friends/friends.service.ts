import { Injectable } from '@nestjs/common';

import { PrismaService } from '../common/prisma/prisma.service';

/** Older messages of the two are deleted. */
const MAX_MESSAGES = 100;

const MESSAGE_SELECT = {
  id: true,
  senderId: true,
  text: true,
  createdAt: true,
  readAt: true,
} as const;

/** The row of two players is the same from both sides. */
const getPair = (one: string, other: string) =>
  one < other
    ? { userAId: one, userBId: other }
    : { userAId: other, userBId: one };

@Injectable()
export class FriendsService {
  constructor(private readonly prisma: PrismaService) {}

  async getFriendIds(userId: string): Promise<string[]> {
    const rows = await this.prisma.friendship.findMany({
      where: {
        acceptedAt: { not: null },
        OR: [{ userAId: userId }, { userBId: userId }],
      },
      select: { userAId: true, userBId: true },
    });
    return rows.map(({ userAId, userBId }) =>
      userAId === userId ? userBId : userAId,
    );
  }

  async areFriends(userId: string, otherId: string): Promise<boolean> {
    const count = await this.prisma.friendship.count({
      where: { ...getPair(userId, otherId), acceptedAt: { not: null } },
    });
    return count > 0;
  }

  /** From the oldest to the newest. */
  async getMessages(userId: string, friendId: string) {
    const messages = await this.prisma.directMessage.findMany({
      where: getPair(userId, friendId),
      select: MESSAGE_SELECT,
      orderBy: { createdAt: 'desc' },
      take: MAX_MESSAGES,
    });
    return messages.reverse();
  }

  async createMessage(senderId: string, friendId: string, text: string) {
    const pair = getPair(senderId, friendId);
    const message = await this.prisma.directMessage.create({
      data: { ...pair, senderId, text },
      select: MESSAGE_SELECT,
    });

    const [oldest] = await this.prisma.directMessage.findMany({
      where: pair,
      select: { createdAt: true },
      orderBy: { createdAt: 'desc' },
      skip: MAX_MESSAGES,
      take: 1,
    });
    if (oldest) {
      await this.prisma.directMessage.deleteMany({
        where: { ...pair, createdAt: { lte: oldest.createdAt } },
      });
    }
    return message;
  }

  /** The ids of the messages that have not been read before. */
  async markRead(userId: string, friendId: string): Promise<string[]> {
    const messages = await this.prisma.directMessage.updateManyAndReturn({
      where: {
        ...getPair(userId, friendId),
        senderId: friendId,
        readAt: null,
      },
      data: { readAt: new Date() },
      select: { id: true },
    });
    return messages.map(({ id }) => id);
  }

  /** How many messages wait for the player, by friends. */
  async getUnread(userId: string): Promise<Record<string, number>> {
    const groups = await this.prisma.directMessage.groupBy({
      by: ['senderId'],
      where: {
        OR: [{ userAId: userId }, { userBId: userId }],
        senderId: { not: userId },
        readAt: null,
      },
      _count: true,
    });
    return Object.fromEntries(
      groups.map(({ senderId, _count }) => [senderId, _count]),
    );
  }
}
