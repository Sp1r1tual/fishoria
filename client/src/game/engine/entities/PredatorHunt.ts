import { randomIn, type RangeType } from '@/game/utils/random';

const FIRST_PAUSE_SEC: RangeType = [18, 60];
const PAUSE_SEC: RangeType = [50, 130];
const TWILIGHT_PACE = 1.6;

const STRIKE_DELAY_SEC: RangeType = [0.1, 0.22];
const TAIL_DELAY_SEC: RangeType = [0.22, 0.4];
const CHASE_CHANCE = 0.35;
const CHASE_DELAY_SEC: RangeType = [0.8, 1.5];
const CHASE_DISTANCE: RangeType = [45, 85];

const FRY_COUNT: RangeType = [4, 8];
const FRY_GRAVITY = 330;

const RIG_DISTANCE = 0.18;
const PLACE_ATTEMPTS = 8;

export interface IHuntScene {
  width: number;
  height: number;
  shoreY: number;
  scale: number;
  isTwilight: boolean;
  isQuiet: boolean;
  rig: { x: number; y: number } | null;
  findPlace: () => { x: number; y: number } | null;
}

export interface IFry {
  x: number;
  y: number;
  vx: number;
  vy: number;
  waterY: number;
  size: number;
}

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
  fryDirection: number | null;
}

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
      fish.vy += FRY_GRAVITY * (fish.size / 3.4) * dt;
      fish.x += fish.vx * dt;
      fish.y += fish.vy * dt;
      if (fish.vy > 0 && fish.y >= fish.waterY)
        onSplash(fish.x, fish.waterY, 0, fish.size / 3.4);
    }
    this.fry = this.fry.filter(({ vy, y, waterY }) => vy <= 0 || y < waterY);
  }
}
