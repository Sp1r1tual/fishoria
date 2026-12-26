import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { PrismaService } from '../../common/prisma/prisma.service';

@Injectable()
export class NewsletterEntity {
  constructor(private readonly prisma: PrismaService) {}

  async isSubscribed(userId: string): Promise<boolean> {
    const count = await this.prisma.newsletterSubscription.count({
      where: { userId },
    });
    return count > 0;
  }

  async subscribe(userId: string) {
    await this.prisma.newsletterSubscription.upsert({
      where: { userId },
      create: { userId },
      update: {},
    });
  }

  async unsubscribe(userId: string) {
    await this.prisma.newsletterSubscription.deleteMany({ where: { userId } });
  }

  async findUserLanguage(userId: string): Promise<string | undefined> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { language: true },
    });
    return user?.language;
  }

  async findLatestNews(since: Date) {
    return this.prisma.news.findFirst({
      where: { isPublished: true, createdAt: { gte: since, lte: new Date() } },
      include: { translations: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findSubscribers() {
    return this.prisma.newsletterSubscription.findMany({
      where: {
        user: {
          isActivated: true,
          bans: {
            none: {
              OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
            },
          },
        },
      },
      include: {
        user: {
          select: {
            email: true,
            username: true,
            language: true,
            profile: { select: { lastLoginAt: true } },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  /**
   * Notes a letter before it is sent. Returns false when the note has changed
   * meanwhile: another run is already sending the letter.
   */
  async moveMark(
    userId: string,
    field: 'lastNewsAt' | 'lastComebackAt',
    from: Date | null,
    to: Date | null,
  ): Promise<boolean> {
    const where: Prisma.NewsletterSubscriptionWhereInput = { userId };
    where[field] = from;
    const { count } = await this.prisma.newsletterSubscription.updateMany({
      where,
      data: { [field]: to },
    });
    return count === 1;
  }
}
