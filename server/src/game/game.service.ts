import { Injectable, BadRequestException } from '@nestjs/common';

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
import { mapPlayerProfile } from '../player/mappers/player.mapper';

@Injectable()
export class GameService {
  constructor(private readonly gameEntity: GameEntity) {}

  async catchFish(userId: string, body: CatchDto) {
    const user = await this.gameEntity.findUser(userId);
    if (!user) throw new BadRequestException('User not found');

    const lang = user.language;

    const profile = await this.gameEntity.findProfile(userId);
    if (!profile) throw new BadRequestException('Profile not found');

    // A lake stays open to those who fished there before its level was raised.
    const isLakeOpen =
      profile.level >= (LAKE_UNLOCK_LEVELS[body.lakeId] ?? 1) ||
      (await this.gameEntity.hasFishedAt(profile.id, body.lakeId));

    const verified = this.verifyCatch(body, isLakeOpen);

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
    return mapPlayerProfile(updatedProfile);
  }

  /**
   * The client decides what was caught, so everything that turns into money,
   * XP, records or quest progress is checked against the server's own config.
   */
  private verifyCatch(body: CatchDto, isLakeOpen: boolean): VerifiedCatch {
    const lakeSpecies = LAKE_SPECIES[body.lakeId];
    if (!lakeSpecies || !isLakeOpen) {
      throw new BadRequestException('game.errors.invalidCatch');
    }

    const isLure = body.baitUsed.startsWith('lure_');
    if ((body.method === 'spinning') !== isLure) {
      throw new BadRequestException('game.errors.invalidCatch');
    }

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
      throw new BadRequestException('game.errors.invalidCatch');
    }

    // Small tolerance for float rounding on the client.
    if (body.weight <= 0 || body.weight > limits.maxWeight + 0.001) {
      throw new BadRequestException('game.errors.invalidCatch');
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
      tackleStrengthExceeded: body.tackleStrengthExceeded ?? false,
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
