import { randomIn, type RangeType } from '@/game/utils/random';

/** Rare: a player sees one in a minute or two. */
const FIRST_PAUSE_SEC: RangeType = [18, 60];
const PAUSE_SEC: RangeType = [50, 130];
/** Predators hunt more at dawn and at dusk. */
const TWILIGHT_PACE = 1.6;

/** The fry jump first, then the predator strikes. */
const STRIKE_DELAY_SEC: RangeType = [0.1, 0.22];
const TAIL_DELAY_SEC: RangeType = [0.22, 0.4];
/** Sometimes it misses and goes for them again. */
const CHASE_CHANCE = 0.35;
const CHASE_DELAY_SEC: RangeType = [0.8, 1.5];
const CHASE_DISTANCE: RangeType = [45, 85];

const FRY_COUNT: RangeType = [4, 8];
const FRY_GRAVITY = 330;

/** It keeps away from the rig, or it would look like a bite. */
const RIG_DISTANCE = 0.18;
const PLACE_ATTEMPTS = 8;

export interface IHuntScene {
  width: number;
  height: number;
  /** Where the water meets the far shore, px. */
  shoreY: number;
  /** Size of things at the near shore. */
  scale: number;
  isTwilight: boolean;
  /** Nothing distracts the player from a bite or a fight. */
  isQuiet: boolean;
  rig: { x: number; y: number } | null;
  /** A place on the water, px. */
  findPlace: () => { x: number; y: number } | null;
}

/** A little fish in the air. */
export interface IFry {
  x: number;
  y: number;
  vx: number;
  vy: number;
  waterY: number;
  size: number;
}

/** `power` 0–1: from a fry that fell back to the strike of a predator. */
export type SplashHandlerType = (
  x: number,
  y: number,
  power: number,
  scale: number,
) => void;

interface IStrike {
  delay: number;
  x: number;
  y: number;
  power: number;
  scale: number;
  /** The fry are thrown this way before the strike, if there are any. */
  fryDirection: number | null;
}

/** Now and then a predator chases the fry somewhere on the lake. */
export class PredatorHunt {
  fry: IFry[] = [];
  private strikes: IStrike[] = [];
  private pause = randomIn(FIRST_PAUSE_SEC);

  update(dt: number, scene: IHuntScene, onSplash: SplashHandlerType): void {
    this.updateFry(dt, onSplash);

    if (this.strikes.length > 0) {
      for (const strike of this.strikes) {
        strike.delay -= dt;
        if (strike.delay > 0) continue;
        if (strike.fryDirection === null) {
          onSplash(strike.x, strike.y, strike.power, strike.scale);
        } else {
          this.scatterFry(strike, strike.fryDirection);
        }
      }
      this.strikes = this.strikes.filter(({ delay }) => delay > 0);
      return;
    }

    this.pause -= dt * (scene.isTwilight ? TWILIGHT_PACE : 1);
    if (this.pause > 0 || !scene.isQuiet) return;

    const place = this.choosePlace(scene);
    if (!place) return;
    this.pause = randomIn(PAUSE_SEC);
    this.start(place, scene);
  }

  private choosePlace(scene: IHuntScene): { x: number; y: number } | null {
    const { width, height, shoreY, rig } = scene;
    for (let i = 0; i < PLACE_ATTEMPTS; i++) {
      const place = scene.findPlace();
      if (!place) return null;
      const depth = (place.y - shoreY) / (height - shoreY);
      const isSeenWell =
        depth > 0.08 &&
        depth < 0.75 &&
        place.x > width * 0.06 &&
        place.x < width * 0.94;
      const isFarFromRig =
        !rig ||
        Math.hypot(place.x - rig.x, place.y - rig.y) > width * RIG_DISTANCE;
      if (isSeenWell && isFarFromRig) return place;
    }
    return null;
  }

  private start(place: { x: number; y: number }, scene: IHuntScene): void {
    const depth = (place.y - scene.shoreY) / (scene.height - scene.shoreY);
    const scale = scene.scale * (0.7 + 0.6 * depth);
    // They flee to the middle of the lake: a second strike stays in sight.
    const direction = place.x < scene.width / 2 ? 1 : -1;
    const power = 0.7 + Math.random() * 0.3;

    this.addStrike(place, 0, direction, power, scale);
    if (Math.random() < CHASE_CHANCE) {
      const distance = randomIn(CHASE_DISTANCE) * scale * direction;
      this.addStrike(
        { x: place.x + distance, y: place.y },
        randomIn(CHASE_DELAY_SEC),
        direction,
        power * 0.7,
        scale,
      );
    }
  }

  private addStrike(
    { x, y }: { x: number; y: number },
    delay: number,
    direction: number,
    power: number,
    scale: number,
  ): void {
    const strikeAt = delay + randomIn(STRIKE_DELAY_SEC);
    const tailX = x + direction * (10 + Math.random() * 10) * scale;
    this.strikes.push(
      { delay, x, y, power, scale, fryDirection: direction },
      { delay: strikeAt, x, y, power, scale, fryDirection: null },
      {
        delay: strikeAt + randomIn(TAIL_DELAY_SEC),
        x: tailX,
        y,
        power: power * 0.6,
        scale,
        fryDirection: null,
      },
    );
  }

  private scatterFry({ x, y, scale }: IStrike, direction: number): void {
    const count = Math.round(randomIn(FRY_COUNT));
    for (let i = 0; i < count; i++) {
      this.fry.push({
        x: x + (Math.random() * 16 - 4) * direction * scale,
        y: y + (Math.random() - 0.5) * 5 * scale,
        vx: (30 + Math.random() * 75) * direction * scale,
        vy: -(55 + Math.random() * 65) * scale,
        waterY: y + (Math.random() - 0.4) * 9 * scale,
        size: (2.6 + Math.random() * 1.6) * scale,
      });
    }
  }

  private updateFry(dt: number, onSplash: SplashHandlerType): void {
    for (const fish of this.fry) {
      // The same fall for a small far fish: `size` carries the scale.
      fish.vy += FRY_GRAVITY * (fish.size / 3.4) * dt;
      fish.x += fish.vx * dt;
      fish.y += fish.vy * dt;
      if (fish.vy > 0 && fish.y >= fish.waterY)
        onSplash(fish.x, fish.waterY, 0, fish.size / 3.4);
    }
    this.fry = this.fry.filter(({ vy, y, waterY }) => vy <= 0 || y < waterY);
  }
}
