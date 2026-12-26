import { getNextCleanup, MaintenanceService } from './maintenance.service';

type Deps = ConstructorParameters<typeof MaintenanceService>;

const ALIVE = '11111111-1111-4111-8111-111111111111';
const GONE = '22222222-2222-4222-8222-222222222222';

const setup = ({
  users = [] as object[],
  files = [] as string[],
  avatars = [[ALIVE, 'profile_01.webp']] as [string, string][],
  isFirst = true,
} = {}) => {
  const entity = {
    findNotActivated: jest.fn().mockResolvedValue(users),
    findAvatars: jest.fn().mockResolvedValue(new Map(avatars)),
  };
  const mail = { sendActivationReminder: jest.fn().mockResolvedValue(true) };
  const storage = {
    listAvatars: jest.fn().mockResolvedValue(files),
    removeAvatars: jest.fn((names: string[]) => Promise.resolve(names.length)),
  };
  const service = new MaintenanceService(
    entity as unknown as Deps[0],
    mail as unknown as Deps[1],
    storage as unknown as Deps[2],
    {
      set: jest.fn().mockResolvedValue(isFirst ? 'OK' : null),
    } as unknown as Deps[3],
    { get: () => 'https://api.test' } as unknown as Deps[4],
  );
  return { service, entity, mail, storage };
};

describe('activation reminders', () => {
  const user = { id: ALIVE, email: 'a@b.c', activationLink: 'secret' };

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2027-01-10T14:20:00Z'));
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('go to those whom the next cleanup deletes', async () => {
    const { service, entity, mail } = setup({ users: [user] });
    await expect(service.sendActivationReminders()).resolves.toEqual({
      sent: 1,
    });
    // Deleted on the 11th at 3:00 are the accounts older than the 10th, 3:00.
    expect(entity.findNotActivated).toHaveBeenCalledWith(
      new Date('2027-01-10T03:00:00Z'),
      expect.any(Number),
    );
    const [, link, timeLeft] = mail.sendActivationReminder.mock.calls[0];
    expect(link).toBe('https://api.test/auth/activate/secret');
    expect(timeLeft / 3_600_000).toBeCloseTo(12.67, 1);
  });

  it('are not sent twice', async () => {
    const { service, mail } = setup({ users: [user], isFirst: false });
    await service.sendActivationReminders();
    expect(mail.sendActivationReminder).not.toHaveBeenCalled();
  });

  it.each([
    ['2027-01-10T02:59:00Z', '2027-01-10T03:00:00Z'],
    ['2027-01-10T03:00:00Z', '2027-01-11T03:00:00Z'],
    ['2027-01-31T14:00:00Z', '2027-02-01T03:00:00Z'],
  ])('at %s the next cleanup is at %s', (now, next) => {
    expect(getNextCleanup(new Date(now))).toEqual(new Date(next));
  });
});

describe('old avatars', () => {
  it('are deleted only when the account is gone', async () => {
    const { service, storage } = setup({
      files: [
        `${ALIVE}.webp`,
        `${GONE}.webp`,
        '.emptyFolderPlaceholder',
        'x.webp',
      ],
    });
    await expect(service.removeOldAvatars()).resolves.toEqual({ removed: 1 });
    expect(storage.removeAvatars).toHaveBeenCalledWith([`${GONE}.webp`]);
  });

  it('with an old name are deleted unless in use', async () => {
    const [used, unused] = [`${ALIVE}_1.webp`, `${ALIVE}_2.webp`];
    const { service, storage } = setup({
      files: [used, unused, `${GONE}_3.webp`],
      avatars: [[ALIVE, `https://x/avatars/${used}?t=5`]],
    });
    await service.removeOldAvatars();
    expect(storage.removeAvatars).toHaveBeenCalledWith([
      unused,
      `${GONE}_3.webp`,
    ]);
  });

  it('stay when no file has an owner', async () => {
    const { service, storage } = setup({
      files: [`${GONE}.webp`],
      avatars: [],
    });
    await expect(service.removeOldAvatars()).resolves.toEqual({ removed: 0 });
    expect(storage.removeAvatars).not.toHaveBeenCalled();
  });

  it('nothing is deleted when all are in place', async () => {
    const { service, storage } = setup({ files: [`${ALIVE}.webp`] });
    await service.removeOldAvatars();
    expect(storage.removeAvatars).not.toHaveBeenCalled();
  });
});
