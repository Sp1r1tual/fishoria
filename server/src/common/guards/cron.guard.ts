import {
  CanActivate,
  ExecutionContext,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';

import { isSameSecret } from '../utils/secret.util';

/**
 * Lets in only the host, which sends CRON_SECRET with its daily calls. For
 * everyone else there is no such page.
 */
@Injectable()
export class CronGuard implements CanActivate {
  constructor(private readonly configService: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const { headers } = context.switchToHttp().getRequest<Request>();
    const secret = this.configService.get<string>('CRON_SECRET');

    if (
      !secret ||
      !isSameSecret(headers.authorization ?? '', `Bearer ${secret}`)
    ) {
      throw new NotFoundException();
    }
    return true;
  }
}
