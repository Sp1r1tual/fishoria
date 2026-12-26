import { Injectable } from '@nestjs/common';

import { PrismaService } from '../../common/prisma/prisma.service';

@Injectable()
export class MaintenanceEntity {
  constructor(private readonly prisma: PrismaService) {}

  async findNotActivated(registeredBefore: Date, limit: number) {
    return this.prisma.user.findMany({
      where: {
        isActivated: false,
        activationLink: { not: null },
        createdAt: { lt: registeredBefore },
      },
      select: {
        id: true,
        email: true,
        username: true,
        language: true,
        activationLink: true,
      },
      orderBy: { createdAt: 'asc' },
      take: limit,
    });
  }

  /** The avatars of those users that still exist, by user id. */
  async findAvatars(ids: string[]): Promise<Map<string, string | null>> {
    const users = await this.prisma.user.findMany({
      where: { id: { in: ids } },
      select: { id: true, avatar: true },
    });
    return new Map(users.map(({ id, avatar }) => [id, avatar]));
  }
}
