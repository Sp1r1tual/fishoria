import { ExecutionContext } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { CronGuard } from './cron.guard';

const SECRET = 'cron-secret-cron-secret';

const call = (secret: string | undefined, authorization?: string) =>
  new CronGuard({ get: () => secret } as unknown as ConfigService).canActivate({
    switchToHttp: () => ({
      getRequest: () => ({ headers: { authorization } }),
    }),
  } as unknown as ExecutionContext);

describe('CronGuard', () => {
  it('lets in the host', () => {
    expect(call(SECRET, `Bearer ${SECRET}`)).toBe(true);
  });

  it.each([
    ['a wrong secret', SECRET, 'Bearer wrong'],
    ['no secret', SECRET, undefined],
    ['anyone while the secret is not set', undefined, 'Bearer undefined'],
    ['an empty secret', '', 'Bearer '],
  ])('hides the page from %s', (_name, secret, authorization) => {
    expect(() => call(secret, authorization)).toThrow('Not Found');
  });
});
