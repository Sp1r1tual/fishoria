import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { Transporter } from 'nodemailer';

import type { ILetter } from './templates/layout';
import {
  getActivationLetter,
  getActivationReminderLetter,
  getBanLetter,
  getComebackLetter,
  getNewsLetter,
  getPasswordChangedLetter,
  getPasswordResetLetter,
  getReportLetter,
  getUnbanLetter,
  type ILetterContext,
  type IReportRow,
} from './templates/letters';

export interface IRecipient {
  email: string;
  language: string;
  username?: string | null;
}

@Injectable()
export class MailService {
  private transporter: Transporter;
  private readonly logger = new Logger(MailService.name);

  constructor(private readonly configService: ConfigService) {
    this.transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: this.configService.get<string>('SMTP_USER'),
        pass: this.configService.get<string>('SMTP_PASSWORD'),
      },
    });
  }

  async sendActivationMail(player: IRecipient, link: string) {
    await this.sendRequired(
      player,
      getActivationLetter(this.getContext(player), link),
    );
  }

  async sendPasswordResetMail(
    player: IRecipient,
    link: string,
    validForMs: number,
  ) {
    await this.sendRequired(
      player,
      getPasswordResetLetter(this.getContext(player), link, validForMs),
    );
  }

  async sendBanMail(
    player: IRecipient,
    reason: string,
    expiresAt?: Date | null,
  ) {
    await this.send(
      player,
      getBanLetter(this.getContext(player), reason, expiresAt),
    );
  }

  async sendUnbanMail(player: IRecipient) {
    await this.send(player, getUnbanLetter(this.getContext(player)));
  }

  async sendPasswordChangedMail(player: IRecipient) {
    await this.send(
      player,
      getPasswordChangedLetter(this.getContext(player), new Date()),
    );
  }

  /** Returns whether the letter has left. */
  sendActivationReminder(
    player: IRecipient,
    link: string,
    timeLeftMs: number,
  ): Promise<boolean> {
    return this.send(
      player,
      getActivationReminderLetter(this.getContext(player), link, timeLeftMs),
    );
  }

  /** Returns whether the letter has left. */
  sendReport(email: string, rows: IReportRow[]): Promise<boolean> {
    const owner = { email, language: 'uk' };
    return this.send(owner, getReportLetter(this.getContext(owner), rows));
  }

  /** Letters by consent. They return whether the letter has left. */
  sendNews(
    player: IRecipient,
    unsubscribeUrl: string,
    news: { title: string; content: string },
  ): Promise<boolean> {
    return this.send(
      player,
      getNewsLetter({ ...this.getContext(player), unsubscribeUrl }, news),
    );
  }

  sendComeback(player: IRecipient, unsubscribeUrl: string): Promise<boolean> {
    return this.send(
      player,
      getComebackLetter({ ...this.getContext(player), unsubscribeUrl }),
    );
  }

  private getContext({ username, language }: IRecipient): ILetterContext {
    return {
      username,
      language,
      siteUrl: this.configService.get<string>('CLIENT_URL')!,
    };
  }

  /** Returns whether the letter has left: a failure is only logged. */
  private async send({ email }: IRecipient, letter: ILetter): Promise<boolean> {
    try {
      await this.transporter.sendMail({
        from: {
          name: 'Fishoria',
          address: this.configService.get<string>('SMTP_USER')!,
        },
        to: email,
        ...letter,
      });
      return true;
    } catch (error) {
      this.logger.error(
        `Failed to send "${letter.subject}" to ${email}`,
        error.stack,
      );
      return false;
    }
  }

  /** For letters the player cannot go on without. */
  private async sendRequired(player: IRecipient, letter: ILetter) {
    if (!(await this.send(player, letter))) {
      throw new InternalServerErrorException('Failed to send email');
    }
  }
}
