import { NewsletterService } from './newsletter.service';

type Deps = ConstructorParameters<typeof NewsletterService>;

const DAY = 24 * 60 * 60 * 1000;
const ago = (days: number) => new Date(Date.now() - days * DAY);

const SECRET = 'cron-secret-cron-secret';
const NEWS = {
  createdAt: ago(1),
  translations: [
    { language: 'en', title: 'New lake', content: '' },
    { language: 'uk', title: 'Нове озеро', content: '' },
  ],
};

const player = (change: object = {}, lastLoginAt: Date | null = ago(0)) => ({
  userId: 'player',
  createdAt: ago(30),
  lastNewsAt: null,
  lastComebackAt: null,
  user: { email: 'a@b.c', language: 'uk', profile: { lastLoginAt } },
  ...change,
});

const setup = (
  subscribers: object[],
  { news = NEWS as object | null, hasSent = true, isMine = true } = {},
) => {
  const mail = {
    sendNews: jest.fn().mockResolvedValue(hasSent),
    sendComeback: jest.fn().mockResolvedValue(hasSent),
  };
  const entity = {
    findLatestNews: jest.fn().mockResolvedValue(news),
    findSubscribers: jest.fn().mockResolvedValue(subscribers),
    findUserLanguage: jest.fn().mockResolvedValue('uk'),
    moveMark: jest.fn().mockResolvedValue(isMine),
  };
  const env: Record<string, string> = {
    API_URL: 'https://api.test',
    JWT_SECRET: 'jwt-secret',
    CRON_SECRET: SECRET,
  };
  const service = new NewsletterService(
    entity as unknown as Deps[0],
    mail as unknown as Deps[1],
    { get: (key: string) => env[key] } as unknown as Deps[2],
  );
  return { service, mail, entity };
};

describe('NewsletterService.sendDue', () => {
  it('sends fresh news once, in the language of the player', async () => {
    const { service, mail } = setup([
      player(),
      player({ userId: 'has-it', lastNewsAt: NEWS.createdAt }),
      player({ userId: 'came-later', createdAt: ago(0) }),
    ]);
    await expect(service.sendDue()).resolves.toEqual({ sent: 1, failed: 0 });
    expect(mail.sendNews).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'a@b.c' }),
      expect.stringContaining('user=player'),
      expect.objectContaining({ title: 'Нове озеро' }),
    );
  });

  it('calls back a player once for every absence', async () => {
    const { service, mail } = setup(
      [
        player({}, ago(22)),
        player({}, ago(20)),
        player({ lastComebackAt: ago(5) }, ago(30)),
        player({ lastComebackAt: ago(60) }, ago(30)),
        player({}, null),
      ],
      { news: null },
    );
    await service.sendDue();
    expect(mail.sendComeback).toHaveBeenCalledTimes(2);
  });

  it('sends one letter at a time', async () => {
    const { service, mail } = setup([player({}, ago(30))]);
    await service.sendDue();
    expect(mail.sendNews).toHaveBeenCalledTimes(1);
    expect(mail.sendComeback).not.toHaveBeenCalled();
  });

  it('leaves out a letter another run has taken', async () => {
    const { service, mail } = setup([player()], { isMine: false });
    await service.sendDue();
    expect(mail.sendNews).not.toHaveBeenCalled();
  });

  it('keeps a failed letter for the next day and gives up after three', async () => {
    const { service, mail, entity } = setup(Array(5).fill(player()), {
      hasSent: false,
    });
    await expect(service.sendDue()).resolves.toEqual({ sent: 0, failed: 3 });
    expect(mail.sendNews).toHaveBeenCalledTimes(3);
    expect(entity.moveMark).toHaveBeenLastCalledWith(
      'player',
      'lastNewsAt',
      NEWS.createdAt,
      null,
    );
  });
});

describe('NewsletterService: who may do what', () => {
  it('accepts only the link made for this player', async () => {
    const { service, mail } = setup([player()]);
    await service.sendDue();
    const url = new URL(mail.sendNews.mock.calls[0][1] as string);
    const token = url.searchParams.get('token')!;

    await expect(service.checkUnsubscribeLink('player', token)).resolves.toBe(
      'uk',
    );
    await expect(
      service.checkUnsubscribeLink('someone-else', token),
    ).rejects.toThrow('Invalid unsubscribe link');
    await expect(service.checkUnsubscribeLink('player', '')).rejects.toThrow();
  });

  it('starts the mailing only for the host', () => {
    const { service } = setup([]);
    expect(service.isCronRequest(`Bearer ${SECRET}`)).toBe(true);
    expect(service.isCronRequest('Bearer wrong')).toBe(false);
    expect(service.isCronRequest()).toBe(false);
  });

  it('starts it for nobody when the secret is not set', () => {
    const service = new NewsletterService(
      {} as Deps[0],
      {} as Deps[1],
      { get: () => undefined } as unknown as Deps[2],
    );
    expect(service.isCronRequest('Bearer undefined')).toBe(false);
    expect(service.isCronRequest('Bearer ')).toBe(false);
  });
});
