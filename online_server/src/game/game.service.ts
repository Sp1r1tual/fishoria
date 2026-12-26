import { Injectable, Logger, OnModuleInit } from '@nestjs/common';

import { RedisService } from '../common/redis/redis.service';
import {
  getHourIndex,
  getShiftTo,
  type IWorldChange,
  type WeatherType,
} from './world-clock';

/** The main server reads it too, for the players who are not online. */
const WORLD_KEY = 'game:world';

@Injectable()
export class GameService implements OnModuleInit {
  private readonly logger = new Logger(GameService.name);
  private change: IWorldChange = { shiftHours: 0, weather: null };

  constructor(private readonly redis: RedisService) {}

  async onModuleInit() {
    try {
      const saved = await this.redis.get<IWorldChange>(WORLD_KEY);
      if (saved) this.change = saved;
    } catch (error) {
      this.logger.warn('The changes of the world are not loaded', error);
    }
  }

  getWorld(): IWorldChange & { now: number } {
    return { now: Date.now(), ...this.change };
  }

  /** Without an hour the usual time comes back. */
  async setGameTime(hour: number | null): Promise<void> {
    const shiftHours = hour === null ? 0 : getShiftTo(hour, Date.now());
    await this.save({ ...this.change, shiftHours });
  }

  async setWeather(weather: WeatherType): Promise<void> {
    const hourIndex = getHourIndex(Date.now());
    await this.save({ ...this.change, weather: { hourIndex, weather } });
  }

  private async save(change: IWorldChange): Promise<void> {
    this.change = change;
    try {
      await this.redis.set(WORLD_KEY, change);
    } catch (error) {
      this.logger.warn('The change of the world is not saved', error);
    }
  }
}
