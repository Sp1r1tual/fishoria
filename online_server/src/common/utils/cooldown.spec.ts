import { Cooldown } from './cooldown';

describe('Cooldown', () => {
  it('lets a key through once per period', () => {
    const cooldown = new Cooldown(1000);
    expect(cooldown.tryUse('a', 0)).toBe(true);
    expect(cooldown.tryUse('a', 999)).toBe(false);
    expect(cooldown.tryUse('b', 999)).toBe(true);
    expect(cooldown.tryUse('a', 1000)).toBe(true);
  });

  it('drops finished entries instead of growing forever', () => {
    const cooldown = new Cooldown(1000);
    for (let i = 0; i < 5000; i++) cooldown.tryUse(`user-${i}`, i * 10);
    expect(cooldown.size).toBeLessThanOrEqual(1000);
  });
});
