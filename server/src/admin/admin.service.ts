import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import type { marked as MarkedType } from 'marked';

import { MailService } from '../mail/mail.service';
import { BanService } from '../common/bans/ban.service';
import { ReportEntity } from '../maintenance/entities/report.entity';

import { AdminEntity } from './entities/admin.entity';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_PLAYERS = 30;

@Injectable()
export class AdminService {
  constructor(
    private readonly adminEntity: AdminEntity,
    private readonly bans: BanService,
    private readonly mailService: MailService,
    private readonly reportEntity: ReportEntity,
  ) {}

  async banUser(
    userId: string,
    reason: string,
    bannedById: string,
    expiresAt?: Date,
  ) {
    if (userId === bannedById) {
      throw new BadRequestException('auth.errors.cannotBanSelf');
    }

    const existingBan = await this.bans.findActive(userId);

    if (existingBan) {
      throw new BadRequestException('admin.errors.alreadyBanned');
    }

    const ban = await this.adminEntity.createBan({
      user: { connect: { id: userId } },
      reason,
      bannedBy: { connect: { id: bannedById } },
      expiresAt,
    });

    await this.bans.remember(ban);

    await this.adminEntity.deleteRefreshTokensByUser(userId);

    const user = await this.adminEntity.findUserById(userId);
    if (user) {
      // Waited for: the host may stop the server right after the answer.
      await this.mailService.sendBanMail(user, reason, expiresAt);
    }

    return ban;
  }

  async unbanUser(userId: string) {
    // First: with the ban gone from the database there is no second try.
    await this.bans.forget(userId);

    const result = await this.adminEntity.deleteBansByUser(userId);
    if (result.count === 0) {
      throw new BadRequestException('admin.errors.notBanned');
    }

    const user = await this.adminEntity.findUserById(userId);
    if (user) {
      await this.mailService.sendUnbanMail(user);
    }
  }

  async findPlayers(query: string, isBanned: boolean) {
    const players = await this.adminEntity.findPlayers(
      query,
      isBanned,
      MAX_PLAYERS,
    );
    return {
      limit: MAX_PLAYERS,
      players: players.map(({ bans, ...player }) => ({
        ...player,
        ban: bans[0] ?? null,
      })),
    };
  }

  async getStats() {
    const stats = await this.reportEntity.collect(
      new Date(Date.now() - WEEK_MS),
    );
    return { ...stats, version: '0.6.0' };
  }

  private getDocsPath(): string {
    const localDocsPath = path.join(process.cwd(), 'docs');
    return fs.existsSync(localDocsPath)
      ? localDocsPath
      : path.join(__dirname, '..', '..', 'docs');
  }

  getDocFiles(): { filename: string; title: string }[] {
    const docsPath = this.getDocsPath();

    if (fs.existsSync(docsPath)) {
      return fs
        .readdirSync(docsPath)
        .filter((f) => f.endsWith('.md'))
        .map((filename) => ({
          filename,
          title: filename.replace('.md', '').replace(/[-_]/g, ' '),
        }));
    }
    return [];
  }

  async getRenderedDoc(filename: string) {
    // Only files that are actually listed in the docs folder may be read.
    // Never build a path from user input: `..%2F` is decoded by Express.
    const allowed = this.getDocFiles().find((f) => f.filename === filename);
    if (!allowed) {
      throw new NotFoundException('Documentation file not found');
    }

    const filePath = path.join(this.getDocsPath(), allowed.filename);

    const { marked } = await (import('marked') as Promise<{
      marked: typeof MarkedType;
    }>);
    const content = fs.readFileSync(filePath, 'utf-8');

    return {
      html: await marked.parse(content),
      filename: allowed.filename,
    };
  }
}
