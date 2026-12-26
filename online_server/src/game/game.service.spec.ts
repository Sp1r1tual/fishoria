import { Logger } from '@nestjs/common';

import { GameService } from './game.service';
import { GAME_TIME_SPEED, getHourIndex } from './world-clock';

type Deps = ConstructorParameters<typeof GameService>;

const getHour = (now: number, shiftHours: number) =>
  (getHourIndex(now) + shiftHours) % 24;

describe('GameService', () => {
  const setup = async (saved: unknown = null) => {
    let stored = saved;
    const redis = {
      get: jest.fn(() => Promise.resolve(stored)),
      set: jest.fn((_key: string, value: unknown) => {
        stored = value;
        return Promise.resolve('OK');
      }),
    };
    const start = async () => {
      const service = new GameService(redis as unknown as Deps[0]);
      await service.onModuleInit();
      return service;
    };
    return { redis, start, service: await start() };
  };

  afterEach(() => jest.restoreAllMocks());

  it('changes nothing until a moderator does', async () => {
    const { service } = await setup();
    expect(service.getWorld()).toMatchObject({ shiftHours: 0, weather: null });
  });

  it.each([0, 5, 23])('makes it %s o clock for all', async (hour) => {
    const { service } = await setup();
    await service.setGameTime(hour);
    const { now, shiftHours } = service.getWorld();
    expect(getHour(now, shiftHours)).toBe(hour);
    expect(shiftHours).toBeLessThan(24);
  });

  it('remembers the changes after a sleep', async () => {
    const { service, start } = await setup();
    await service.setGameTime(21);
    await service.setWeather('rain');
    const { shiftHours, weather } = service.getWorld();
    expect(weather?.weather).toBe('rain');

    const woken = await start();
    expect(woken.getWorld()).toMatchObject({ shiftHours, weather });

    await woken.setGameTime(null);
    expect(woken.getWorld()).toMatchObject({ shiftHours: 0, weather });
  });

  it('goes on without Redis', async () => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    const { service, redis } = await setup();
    redis.set.mockRejectedValue(new Error('Redis is down'));
    await service.setWeather('cloudy');
    expect(service.getWorld().weather?.weather).toBe('cloudy');
  });

  it('does not bring the same hour every day', () => {
    const DAY_MS = 24 * 60 * 60 * 1000;
    const hours = Array.from({ length: 30 }, (_, day) =>
      getHour(Date.UTC(2026, 0, 1, 17) + day * DAY_MS, 0),
    );
    expect(new Set(hours).size).toBeGreaterThan(15);
    expect(GAME_TIME_SPEED % 1).not.toBe(0);
  });
});
