import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'crypto';

import { MailService } from '../mail/mail.service';
import { NewsletterEntity } from './entities/newsletter.entity';

const DAY = 24 * 60 * 60 * 1000;
/** Older news is no news: a new subscriber does not need it either. */
const NEWS_MAX_AGE = 14 * DAY;
const ABSENCE = 21 * DAY;
/** The host stops a run that takes too long. The rest goes the next day. */
const RUN_BUDGET_MS = 40_000;
const MAX_FAILURES = 3;

type Subscriber = Awaited<
  ReturnType<NewsletterEntity['findSubscribers']>
>[number];
type News = NonNullable<
  Awaited<ReturnType<NewsletterEntity['findLatestNews']>>
>;

interface IDueLetter {
  field: 'lastNewsAt' | 'lastComebackAt';
  mark: Date;
  send: (unsubscribeUrl: string) => Promise<boolean>;
}

const isSame = (a: string, b: string): boolean => {
  const [first, second] = [Buffer.from(a), Buffer.from(b)];
  return first.length === second.length && timingSafeEqual(first, second);
};

@Injectable()
export class NewsletterService {
  private readonly logger = new Logger(NewsletterService.name);

  constructor(
    private readonly newsletterEntity: NewsletterEntity,
    private readonly mailService: MailService,
    private readonly configService: ConfigService,
  ) {}

  async getSubscription(userId: string) {
    return { isSubscribed: await this.newsletterEntity.isSubscribed(userId) };
  }

  async updateSubscription(userId: string, isSubscribed: boolean) {
    if (isSubscribed) await this.newsletterEntity.subscribe(userId);
    else await this.newsletterEntity.unsubscribe(userId);
    return { isSubscribed };
  }

  /** Checks the link of a letter. Returns the language of the player. */
  async checkUnsubscribeLink(userId: string, token: string): Promise<string> {
    if (!isSame(token, this.sign(userId))) {
      throw new ForbiddenException('Invalid unsubscribe link');
    }
    return (await this.newsletterEntity.findUserLanguage(userId)) ?? 'en';
  }

  async unsubscribe(userId: string) {
    await this.newsletterEntity.unsubscribe(userId);
  }

  isCronRequest(authorization = ''): boolean {
    const secret = this.configService.get<string>('CRON_SECRET');
    return !!secret && isSame(authorization, `Bearer ${secret}`);
  }

  /** Sends what is due today, at most one letter to a player. */
  async sendDue() {
    const startedAt = Date.now();
    const news = await this.newsletterEntity.findLatestNews(
      new Date(startedAt - NEWS_MAX_AGE),
    );
    const subscribers = await this.newsletterEntity.findSubscribers();
    let sent = 0;
    let failed = 0;

    for (const subscriber of subscribers) {
      if (Date.now() - startedAt > RUN_BUDGET_MS) break;
      if (failed >= MAX_FAILURES) break;

      const letter = this.getDueLetter(subscriber, news);
      if (!letter) continue;

      const { userId } = subscriber;
      const { field, mark } = letter;
      const previous = subscriber[field];
      const isMine = await this.newsletterEntity.moveMark(
        userId,
        field,
        previous,
        mark,
      );
      if (!isMine) continue;

      if (await letter.send(this.getUnsubscribeUrl(userId))) {
        sent++;
      } else {
        failed++;
        await this.newsletterEntity.moveMark(userId, field, mark, previous);
      }
    }

    this.logger.log(`Newsletter: ${sent} sent, ${failed} failed`);
    return { sent, failed };
  }

  private getDueLetter(
    { user, createdAt, lastNewsAt, lastComebackAt }: Subscriber,
    news: News | null,
  ): IDueLetter | null {
    if (news && news.createdAt > (lastNewsAt ?? createdAt)) {
      const text =
        news.translations.find((t) => t.language === user.language) ??
        news.translations.find((t) => t.language === 'en') ??
        news.translations[0];
      if (text) {
        return {
          field: 'lastNewsAt',
          mark: news.createdAt,
          send: (url) => this.mailService.sendNews(user, url, text),
        };
      }
    }

    // Once for every absence.
    const lastLoginAt = user.profile?.lastLoginAt;
    if (
      lastLoginAt &&
      Date.now() - lastLoginAt.getTime() > ABSENCE &&
      (!lastComebackAt || lastComebackAt < lastLoginAt)
    ) {
      return {
        field: 'lastComebackAt',
        mark: new Date(),
        send: (url) => this.mailService.sendComeback(user, url),
      };
    }

    return null;
  }

  private getUnsubscribeUrl(userId: string): string {
    const url = new URL(
      `${this.configService.get<string>('API_URL')!.replace(/\/+$/, '')}/newsletter/unsubscribe`,
    );
    url.searchParams.set('user', userId);
    url.searchParams.set('token', this.sign(userId));
    return url.toString();
  }

  private sign(userId: string): string {
    return createHmac('sha256', this.configService.get<string>('JWT_SECRET')!)
      .update(`newsletter-unsubscribe:${userId}`)
      .digest('hex');
  }
}
