import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { MailService } from './mail.service';

describe('MailService', () => {
  const player = { email: 'fisher@b.c', language: 'uk', username: 'Рибалка' };

  const setup = (sendMail: jest.Mock) => {
    const service = new MailService({
      get: (key: string) =>
        key === 'CLIENT_URL' ? 'https://site.test' : 'game@b.c',
    } as unknown as ConfigService);
    Object.assign(service, { transporter: { sendMail } });
    return service;
  };

  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('writes in the name of the game, with a text version', async () => {
    const sendMail = jest.fn().mockResolvedValue({});
    await setup(sendMail).sendUnbanMail(player);
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        from: { name: 'Fishoria', address: 'game@b.c' },
        to: 'fisher@b.c',
        text: expect.stringContaining('Рибалка'),
        html: expect.stringContaining('<html'),
      }),
    );
  });

  it('fails when a letter with a link was not sent, but not over a ban', async () => {
    const service = setup(jest.fn().mockRejectedValue(new Error('down')));
    await expect(service.sendActivationMail(player, 'link')).rejects.toThrow();
    await expect(
      service.sendPasswordResetMail(player, 'link', 60_000),
    ).rejects.toThrow();
    await expect(service.sendBanMail(player, 'спам')).resolves.toBeUndefined();
  });
});
