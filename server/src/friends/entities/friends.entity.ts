import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { PrismaService } from '../../common/prisma/prisma.service';

/** What players may see of each other. Never the email. */
const PLAYER_SELECT = {
  id: true,
  username: true,
  avatar: true,
  role: true,
  profile: { select: { level: true } },
} as const;

/** The row of two players is the same from both sides. */
const getPair = (one: string, other: string) =>
  one < other
    ? { userAId: one, userBId: other }
    : { userAId: other, userBId: one };

@Injectable()
export class FriendsEntity {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(userId: string) {
    return this.prisma.friendship.findMany({
      where: { OR: [{ userAId: userId }, { userBId: userId }] },
      include: {
        userA: { select: PLAYER_SELECT },
        userB: { select: PLAYER_SELECT },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async find(userId: string, otherId: string) {
    return this.prisma.friendship.findUnique({
      where: { userAId_userBId: getPair(userId, otherId) },
    });
  }

  /** Friends and own requests. Those of others must not use up the limit. */
  async count(userId: string) {
    return this.prisma.friendship.count({
      where: {
        AND: [
          { OR: [{ userAId: userId }, { userBId: userId }] },
          { OR: [{ acceptedAt: { not: null } }, { requestedById: userId }] },
        ],
      },
    });
  }

  /** Returns false when the two have got a row in the meantime. */
  async create(userId: string, otherId: string) {
    const { count } = await this.prisma.friendship.createMany({
      data: { ...getPair(userId, otherId), requestedById: userId },
      skipDuplicates: true,
    });
    return count > 0;
  }

  /** Only the one who was asked may accept. */
  async accept(userId: string, requesterId: string) {
    const { count } = await this.prisma.friendship.updateMany({
      where: {
        ...getPair(userId, requesterId),
        requestedById: requesterId,
        acceptedAt: null,
      },
      data: { acceptedAt: new Date() },
    });
    return count > 0;
  }

  async remove(userId: string, otherId: string) {
    await this.prisma.friendship.deleteMany({
      where: getPair(userId, otherId),
    });
  }

  async findBlocked(userId: string) {
    const rows = await this.prisma.playerBlock.findMany({
      where: { blockerId: userId },
      select: { blocked: { select: PLAYER_SELECT } },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(({ blocked }) => blocked);
  }

  /** Whoever of the two has blocked the other. */
  async isBlocked(userId: string, otherId: string) {
    const count = await this.prisma.playerBlock.count({
      where: {
        OR: [
          { blockerId: userId, blockedId: otherId },
          { blockerId: otherId, blockedId: userId },
        ],
      },
    });
    return count > 0;
  }

  /** The friendship or the request ends at the same moment. */
  async block(userId: string, otherId: string) {
    await this.prisma.$transaction([
      this.prisma.playerBlock.createMany({
        data: { blockerId: userId, blockedId: otherId },
        skipDuplicates: true,
      }),
      this.prisma.friendship.deleteMany({ where: getPair(userId, otherId) }),
    ]);
  }

  async unblock(userId: string, otherId: string) {
    await this.prisma.playerBlock.deleteMany({
      where: { blockerId: userId, blockedId: otherId },
    });
  }

  async findStats(userId: string) {
    return this.prisma.lakeStatistic.findMany({
      where: { profile: { userId } },
      select: {
        lakeId: true,
        totalCaught: true,
        totalWeight: true,
        records: true,
      },
    });
  }

  async isPlayer(userId: string) {
    const count = await this.prisma.user.count({
      where: { id: userId, username: { not: null } },
    });
    return count > 0;
  }

  /**
   * Those whose name begins with the query come before the rest. Nobody finds
   * the players who have blocked them.
   */
  async search(userId: string, query: string, limit: number) {
    const findBy = (
      username: Prisma.StringNullableFilter,
      found: string[],
      take: number,
    ) =>
      this.prisma.user.findMany({
        where: {
          id: { notIn: [userId, ...found] },
          isActivated: true,
          blocksMade: { none: { blockedId: userId } },
          username: { ...username, mode: 'insensitive' },
        },
        select: PLAYER_SELECT,
        orderBy: { username: 'asc' },
        take,
      });

    const first = await findBy({ startsWith: query }, [], limit);
    if (first.length === limit) return first;

    const rest = await findBy(
      { contains: query },
      first.map(({ id }) => id),
      limit - first.length,
    );
    return [...first, ...rest];
  }
}

export type FoundPlayer = Awaited<ReturnType<FriendsEntity['search']>>[number];
