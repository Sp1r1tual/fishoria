import { Logger } from '@nestjs/common';

import { BanService } from './ban.service';

type Deps = ConstructorParameters<typeof BanService>;

describe('BanService', () => {
  const setUp = (redis: Record<string, jest.Mock>, isDown = false) => {
    const findFirst = jest.fn().mockResolvedValue({ reason: 'spam' });
    const service = new BanService(
      { userBan: { findFirst } } as unknown as Deps[0],
      {
        attempt: (action: () => unknown, otherwise: () => unknown) =>
          isDown ? otherwise() : action(),
        ...redis,
      } as unknown as Deps[1],
    );
    return { service, findFirst };
  };

  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it('asks the database only when Redis is down', async () => {
    const get = jest.fn().mockResolvedValue(null);
    const up = setUp({ get });
    await expect(up.service.getReason('u1')).resolves.toBeNull();
    expect(up.findFirst).not.toHaveBeenCalled();

    const down = setUp({}, true);
    await expect(down.service.getReason('u1')).resolves.toBe('spam');
  });

  it('remembers a temporary ban no longer than it lasts', async () => {
    const set = jest.fn().mockResolvedValue('OK');
    const { service } = setUp({ set });
    const ban = {
      userId: 'u1',
      reason: 'spam',
      expiresAt: new Date(Date.now() + 60_000),
    } as Parameters<BanService['remember']>[0];
    await service.remember(ban);
    const [key, , { ex }] = set.mock.calls[0] as [
      string,
      string,
      { ex: number },
    ];
    expect(key).toBe('ban:u1');
    expect(ex).toBeGreaterThan(50);
    expect(ex).toBeLessThanOrEqual(60);

    set.mockRejectedValue(new Error('down'));
    await expect(service.remember(ban)).resolves.toBeUndefined();
  });
});
