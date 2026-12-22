import { BAN_KEY_MAX_TTL_SECONDS, getBanKeyTtl } from './ban.util';
import { getDaysDifference } from './date.util';
import { normalizeEmail } from './email.util';

describe('getBanKeyTtl', () => {
  const now = Date.UTC(2026, 0, 1);

  it('never outlives the ban', () => {
    expect(getBanKeyTtl(new Date(now + 90_000), now)).toBe(90);
  });

  it('caps long and permanent bans', () => {
    const inAYear = new Date(now + 365 * 24 * 60 * 60 * 1000);
    expect(getBanKeyTtl(inAYear, now)).toBe(BAN_KEY_MAX_TTL_SECONDS);
    expect(getBanKeyTtl(null, now)).toBe(BAN_KEY_MAX_TTL_SECONDS);
  });

  it('is always a TTL Redis accepts', () => {
    expect(getBanKeyTtl(new Date(now), now)).toBe(1);
  });
});

describe('getDaysDifference', () => {
  it('compares calendar dates, not hours', () => {
    const lateEvening = new Date(2026, 4, 10, 23, 59);
    const justAfterMidnight = new Date(2026, 4, 11, 0, 1);
    expect(getDaysDifference(justAfterMidnight, lateEvening)).toBe(1);
    expect(getDaysDifference(lateEvening, new Date(2026, 4, 10, 0, 0))).toBe(0);
  });

  it('counts every day of the year once, also when the clocks change', () => {
    for (let day = 1; day <= 365; day++) {
      const today = new Date(2026, 0, day, 12);
      const yesterday = new Date(2026, 0, day - 1, 12);
      expect(getDaysDifference(today, yesterday)).toBe(1);
    }
  });
});

describe('normalizeEmail', () => {
  it('trims and lowercases', () => {
    expect(normalizeEmail(' Fisher@Example.COM ')).toBe('fisher@example.com');
  });
});
