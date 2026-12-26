import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
} from '@nestjs/common';
import type { GearItem, PlayerProfile } from '@prisma/client';

import { GameEntity, type VerifiedCatch } from './entities/game.entity';
import { CatchDto } from './dto/catch.dto';
import { BreakDto } from './dto/break-gear.dto';
import { FISH_SPECIES_MULTIPLIERS } from '../common/configs/prices.config';
import { EXPERIENCE, TRASH_ITEMS } from '../common/configs/game.config';
import {
  CATCH_LENGTH,
  FISH_SPECIES_LIMITS,
  LAKE_SPECIES,
  LAKE_UNLOCK_LEVELS,
  MIN_WEAR_PER_CATCH,
  TROPHY_WEIGHT_RATIO,
} from '../common/configs/fish.config';
import { RedisService } from '../common/redis/redis.service';
import { mapPlayerProfile } from '../player/mappers/player.mapper';
import {
  addCatchTime,
  getEquippedLimit,
  getHeaviestCatch,
  takesBait,
} from './utils/catch-rules.util';

type Angler = PlayerProfile & { gearItems: GearItem[] };

/** Written by the online server when a moderator changes the time or weather. */
const WORLD_KEY = 'game:world';

const getPaceKey = (userId: string) => `game:busy_until:${userId}`;

@Injectable()
export class GameService {
  private readonly logger = new Logger(GameService.name);

  constructor(
    private readonly gameEntity: GameEntity,
    private readonly redis: RedisService,
  ) {}

  async getWorld() {
    const change = await this.redis.getCached<object>(WORLD_KEY);
    return { shiftHours: 0, weather: null, ...change, now: Date.now() };
  }

  async catchFish(userId: string, body: CatchDto) {
    const user = await this.gameEntity.findUser(userId);
    if (!user) throw new BadRequestException('User not found');

    const lang = user.language;

    const paceKey = getPaceKey(userId);
    const [profile, busyUntil] = await Promise.all([
      this.gameEntity.findProfileWithGear(userId),
      this.redis.getCached<number>(paceKey),
    ]);
    if (!profile) throw new BadRequestException('Profile not found');

    const isLakeOpen =
      profile.level >= (LAKE_UNLOCK_LEVELS[body.lakeId] ?? 1) ||
      (await this.gameEntity.hasFishedAt(profile.id, body.lakeId));

    const verified = this.verifyCatch(body, profile, isLakeOpen);

    const now = Date.now();
    const nextBusyUntil = addCatchTime(busyUntil ?? 0, verified.weight, now);
    if (nextBusyUntil === null) {
      this.logger.warn(`Catches come too fast: player ${profile.id}`);
      throw new HttpException(
        'game.errors.catchTooFast',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const multiplier = FISH_SPECIES_MULTIPLIERS[verified.speciesId] || 1.0;
    const weightXp = Math.ceil(
      (verified.weight || 0) * EXPERIENCE.baseXpPerKg * multiplier,
    );
    const xpGain = verified.isTrash
      ? EXPERIENCE.minXpPerCatch
      : Math.max(EXPERIENCE.minXpPerCatch, weightXp);

    const updatedProfile = await this.gameEntity.executeCatchFishTx(
      profile,
      verified,
      xpGain,
      lang,
    );
    await this.redis.setCached(
      paceKey,
      nextBusyUntil,
      Math.ceil((nextBusyUntil - now) / 1000),
    );
    return mapPlayerProfile(updatedProfile);
  }

  /**
   * The client decides what was caught, so everything that turns into money,
   * XP, records or quest progress is checked against the server's own config.
   */
  private verifyCatch(
    body: CatchDto,
    profile: Angler,
    isLakeOpen: boolean,
  ): VerifiedCatch {
    // The reason goes to the log only: it must not teach how to get around.
    const refuse = (reason: string): never => {
      this.logger.warn(`Catch refused, ${reason}: player ${profile.id}`);
      throw new BadRequestException('game.errors.invalidCatch');
    };

    const lakeSpecies = LAKE_SPECIES[body.lakeId];
    if (!lakeSpecies || !isLakeOpen) return refuse('closed lake');

    const isLure = body.baitUsed.startsWith('lure_');
    if ((body.method === 'spinning') !== isLure) {
      return refuse('bait of another method');
    }

    const { gearItems } = profile;
    const heaviest = getHeaviestCatch(gearItems, body.method, body.baitUsed);
    if (heaviest === 0) return refuse('no tackle');

    const rodDamage = body.rodDamage ?? 0;
    const reelDamage = body.reelDamage ?? 0;

    if (TRASH_ITEMS.includes(body.speciesId)) {
      return {
        ...body,
        speciesName: body.speciesId,
        weight: 0,
        length: 0,
        isReleased: true,
        isTrash: true,
        isTrophy: false,
        rodDamage,
        reelDamage,
        tackleStrengthExceeded: false,
      };
    }

    const limits = FISH_SPECIES_LIMITS[body.speciesId];
    if (!limits || !lakeSpecies.includes(body.speciesId)) {
      return refuse('no such fish in the lake');
    }
    if (!takesBait(body.speciesId, body.baitUsed)) {
      return refuse(`wrong bait for ${body.speciesId}`);
    }
    if (body.weight <= 0 || body.weight > limits.maxWeight + 0.001) {
      return refuse('impossible weight');
    }
    if (body.weight > heaviest) {
      return refuse(`${body.weight} kg on tackle for ${heaviest} kg`);
    }

    const weight = Math.min(body.weight, limits.maxWeight);
    const maxLength =
      limits.maxWeight * CATCH_LENGTH.lengthPerKg + CATCH_LENGTH.lengthJitter;
    const length = Math.min(
      Math.max(body.length, CATCH_LENGTH.minLength),
      maxLength,
    );

    return {
      ...body,
      weight,
      length,
      isReleased: body.isReleased ?? false,
      isTrash: false,
      isTrophy: weight >= limits.maxWeight * TROPHY_WEIGHT_RATIO,
      rodDamage: Math.max(rodDamage, MIN_WEAR_PER_CATCH.rod),
      reelDamage: Math.max(reelDamage, MIN_WEAR_PER_CATCH.reel),
      tackleStrengthExceeded: weight > getEquippedLimit(gearItems, profile),
    };
  }

  async breakGear(userId: string, body: BreakDto) {
    const user = await this.gameEntity.findUser(userId);
    if (!user) throw new BadRequestException('User not found');

    const lang = user.language;

    const profile = await this.gameEntity.findProfile(userId);
    if (!profile) throw new BadRequestException('Profile not found');

    const updatedProfile = await this.gameEntity.executeBreakGearTx(
      profile,
      body,
      lang,
    );
    return mapPlayerProfile(updatedProfile);
  }
}
