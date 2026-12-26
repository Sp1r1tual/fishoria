import { Injectable, Logger } from '@nestjs/common';

import { RedisService } from '../common/redis/redis.service';
import type { IReportRow } from '../mail/templates/letters';
import { MailService } from '../mail/mail.service';
import { ReportEntity } from './entities/report.entity';

const DAY = 24 * 60 * 60 * 1000;
const REPORT_EMAIL = 'atmosphoria.software@gmail.com';

const TOTALS_KEY = 'report:totals';
const SENT_KEY = 'report:sent';
/** Less than a week, so the next report is never taken for a repeat. */
const SENT_TTL_SEC = (3 * DAY) / 1000;

interface ITotals {
  caught: number;
  weightKg: number;
}

const formatNumber = (value: number, digits = 0): string =>
  value.toLocaleString('uk', { maximumFractionDigits: digits });

@Injectable()
export class ReportService {
  private readonly logger = new Logger(ReportService.name);

  constructor(
    private readonly reportEntity: ReportEntity,
    private readonly mailService: MailService,
    private readonly redis: RedisService,
  ) {}

  async sendWeekly() {
    // The host may call twice by mistake.
    const isFirst = await this.redis.set(SENT_KEY, '1', {
      nx: true,
      ex: SENT_TTL_SEC,
    });
    if (!isFirst) return { sent: false };

    const stats = await this.reportEntity.collect(
      new Date(Date.now() - 7 * DAY),
    );
    const previous = await this.redis.get<ITotals>(TOTALS_KEY);
    const sent = await this.mailService.sendReport(
      REPORT_EMAIL,
      this.getRows(stats, previous),
    );

    if (sent) {
      const { caught, weightKg } = stats;
      await this.redis.set(TOTALS_KEY, { caught, weightKg });
    } else {
      await this.redis.del(SENT_KEY);
    }

    this.logger.log(`Weekly report: ${sent ? 'sent' : 'failed'}`);
    return { sent };
  }

  /**
   * Fish that are sold or released leave the database, so the catches of the
   * week are the difference between the totals of two reports.
   */
  private getRows(
    stats: Awaited<ReturnType<ReportEntity['collect']>>,
    previous: ITotals | null,
  ): IReportRow[] {
    const withGrowth = (total: number, before?: number) => {
      const growth = total - (before ?? total);
      return growth > 0
        ? `+${formatNumber(growth)} (усього ${formatNumber(total)})`
        : `усього ${formatNumber(total)}`;
    };

    return [
      {
        label: 'Нові гравці',
        value: `+${formatNumber(stats.newPlayers)} (усього ${formatNumber(stats.players)})`,
      },
      {
        label: 'Заходили в гру',
        value: formatNumber(stats.activePlayers),
      },
      {
        label: 'Спіймано риби',
        value: withGrowth(stats.caught, previous?.caught),
      },
      {
        label: 'Вага улову, кг',
        value: withGrowth(stats.weightKg, previous?.weightKg),
      },
      {
        label: 'Отримано досягнень',
        value: formatNumber(stats.newAchievements),
      },
      {
        label: 'Підписані на новини',
        value: formatNumber(stats.subscribers),
      },
      {
        label: 'Чекають активації',
        value: formatNumber(stats.notActivated),
      },
      { label: 'Заблоковані', value: formatNumber(stats.bans) },
      {
        label: 'Розмір бази',
        value: `${formatNumber(stats.databaseBytes / 1024 / 1024, 1)} МБ`,
      },
    ];
  }
}
