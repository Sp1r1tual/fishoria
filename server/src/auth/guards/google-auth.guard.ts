import { ExecutionContext, Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import type { Request } from 'express';

import { normalizeLanguage } from '../../common/utils/language.util';

/**
 * Sends the language of the site to Google and gets it back as `state`: a new
 * account must speak the language of the player from the start.
 */
@Injectable()
export class GoogleAuthGuard extends AuthGuard('google') {
  getAuthenticateOptions(context: ExecutionContext) {
    const { lang } = context.switchToHttp().getRequest<Request>().query;

    return { state: normalizeLanguage(lang) };
  }
}
