import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { RedisService } from './redis.service';

/**
 * Only the network is faked. The Upstash client parses stored JSON on its own,
 * and these tests are about how the helpers cope with exactly that.
 */
describe('RedisService cache helpers', () => {
  const service = new RedisService({
    get: (key: string) =>
      key.endsWith('URL') ? 'https://redis.test' : 'token',
  } as unknown as ConfigService);

  const fetchMock = jest.fn();
  const realFetch = global.fetch;

  const answer = (result: string | null) =>
    fetchMock.mockResolvedValue(
      Response.json([
        { result: result && Buffer.from(result).toString('base64') },
      ]),
    );
  const fail = () =>
    fetchMock.mockResolvedValue(
      Response.json({ error: 'down' }, { status: 400 }),
    );

  beforeEach(() => {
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
});
