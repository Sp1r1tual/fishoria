import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { Request } from 'express';

@Injectable()
export class CsrfGuard implements CanActivate {
  private readonly logger = new Logger(CsrfGuard.name);

  private readonly publicPaths = new Set([
    '/auth/login',
    '/auth/register',
    '/auth/resend-activation',
    '/auth/forgot-password',
    '/auth/verify-reset-token',
    '/auth/reset-password',
    '/auth/refresh',
    // Mail programs call it without cookies. The link carries its own proof.
    '/newsletter/unsubscribe',
  ]);

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();

    if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
      return true;
    }

    // Match the path exactly: `request.url` also contains the query string,
    // so `/player/reset?/auth/login` must not count as a public route.
    const path = (request.path || '').replace(/\/+$/, '') || '/';
    if (this.publicPaths.has(path)) {
      return true;
    }

    // Skip CSRF for Bearer tokens (mobile apps)
    if (request.headers.authorization?.startsWith('Bearer ')) {
      return true;
    }

    const csrfCookie = request.cookies['XSRF-TOKEN'];
    const csrfHeader = request.headers['x-xsrf-token'];

    if (!csrfCookie || !csrfHeader || csrfCookie !== csrfHeader) {
      // Never log the values: they are live tokens.
      this.logger.warn(
        `CSRF check failed on ${path}: cookie ${csrfCookie ? 'present' : 'missing'}, header ${csrfHeader ? 'present' : 'missing'}`,
      );
      throw new ForbiddenException('CSRF token validation failed');
    }

    return true;
  }
}
