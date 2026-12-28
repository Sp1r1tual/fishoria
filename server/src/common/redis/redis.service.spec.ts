import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { RedisService } from './redis.service';

describe('RedisService cache helpers', () => {
  let service: RedisService;

  const fetchMock = jest.fn();
  const realFetch = global.fetch;

  const answer = (result: string | null) =>
    fetchMock.mockResolvedValue(Response.json([{ result }]));
  const fail = () =>
    fetchMock.mockResolvedValue(
      Response.json({ error: 'down' }, { status: 400 }),
    );

  beforeEach(() => {
    service = new RedisService({
      get: (key: string) =>
        key.endsWith('URL') ? 'https://redis.test' : 'token',
    } as unknown as ConfigService);
    fetchMock.mockReset();
    global.fetch = fetchMock;
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => {
    global.fetch = realFetch;
    jest.restoreAllMocks();
  });

  it('reads back what was stored as JSON', async () => {
    answer(JSON.stringify([{ id: 'q1', title: 'Щука' }]));
    await expect(service.getCached('key')).resolves.toEqual([
      { id: 'q1', title: 'Щука' },
    ]);
  });

  it('treats a missing key, a broken value and a failure as a miss', async () => {
    answer(null);
    await expect(service.getCached('key')).resolves.toBeNull();
    answer('{oops');
    await expect(service.getCached('key')).resolves.toBeNull();
    fail();
    await expect(service.getCached('key')).resolves.toBeNull();
  });

  it('stores JSON with a TTL and does not throw when the write fails', async () => {
    answer('OK');
    await service.setCached('key', [1], 60);
    const [, request] = fetchMock.mock.calls[0] as [string, { body: string }];
    expect(request.body).toContain(
      JSON.stringify(['set', 'key', '[1]', 'ex', 60]),
    );

    fail();
    await expect(service.setCached('key', [1], 60)).resolves.toBeUndefined();
  });

  it('starts and answers without Redis, and does not wait for it each time', async () => {
    fail();
    await expect(service.onModuleInit()).resolves.toBeUndefined();
    const { length } = fetchMock.mock.calls;
    const ask = () =>
      service.attempt(
        () => service.get<string>('key'),
        () => 'other',
      );
    await expect(ask()).resolves.toBe('other');
    expect(fetchMock).toHaveBeenCalledTimes(length);

    jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 60_000);
    answer(JSON.stringify('back'));
    await expect(ask()).resolves.toBe('back');
  });
});
