import type { IReportRow } from '../mail/templates/letters';
import { ReportService } from './report.service';

type Deps = ConstructorParameters<typeof ReportService>;

const STATS = {
  players: 48,
  newPlayers: 3,
  notActivated: 1,
  activePlayers: 7,
  newAchievements: 2,
  subscribers: 5,
  bans: 0,
  caught: 1250,
  weightKg: 900.4,
  databaseBytes: 15.5 * 1024 * 1024,
};

const setup = ({
  previous = null as object | null,
  hasSent = true,
  isFirst = true,
} = {}) => {
  const redis = {
    set: jest.fn().mockResolvedValue(isFirst ? 'OK' : null),
    get: jest.fn().mockResolvedValue(previous),
    del: jest.fn().mockResolvedValue(1),
  };
  const mail = { sendReport: jest.fn().mockResolvedValue(hasSent) };
  const service = new ReportService(
    { collect: () => Promise.resolve(STATS) } as unknown as Deps[0],
    mail as unknown as Deps[1],
    redis as unknown as Deps[2],
  );
  const getValue = (label: string) =>
    (mail.sendReport.mock.calls[0][1] as IReportRow[])
      .find((row) => row.label === label)
      ?.value.replace(/\s/g, ' ');
  return { service, redis, mail, getValue };
};

describe('ReportService', () => {
  it('counts the catches of the week from the last report', async () => {
    const { service, redis, getValue } = setup({
      previous: { caught: 1200, weightKg: 880.4 },
    });
    await expect(service.sendWeekly()).resolves.toEqual({ sent: true });
    expect(getValue('Нові гравці')).toBe('+3 (усього 48)');
    expect(getValue('Спіймано риби')).toBe('+50 (усього 1 250)');
    expect(getValue('Вага улову, кг')).toBe('+20 (усього 900)');
    expect(getValue('Розмір бази')).toBe('15,5 МБ');
    expect(redis.set).toHaveBeenLastCalledWith('report:totals', {
      caught: 1250,
      weightKg: 900.4,
    });
  });

  it('shows only the totals in the first report', async () => {
    const { service, getValue } = setup();
    await service.sendWeekly();
    expect(getValue('Спіймано риби')).toBe('усього 1 250');
  });

  it('is not sent twice', async () => {
    const { service, mail } = setup({ isFirst: false });
    await expect(service.sendWeekly()).resolves.toEqual({ sent: false });
    expect(mail.sendReport).not.toHaveBeenCalled();
  });

  it('can be sent again after a failure, with the same week', async () => {
    const { service, redis } = setup({ hasSent: false });
    await service.sendWeekly();
    expect(redis.del).toHaveBeenCalledWith('report:sent');
    expect(redis.set).toHaveBeenCalledTimes(1);
  });
});
