import type { IFishSpeciesConfig } from '@/common/types';

import type { Fish } from '@/game/domain/fish/Fish';
import {
  getRunPower,
  getSlackPower,
  type IFightState,
} from '@/game/domain/fish/FishFight';
import { mix } from '@/game/utils/MathUtils';

import { FIGHT, REELING_PHYSICS } from '@/common/configs/game';

interface IMoveFishParams {
  /** 0–1: strength of the fish, see `getStrength`. */
  strength: number;
  /** How hard it is on the line, see `getLoad`. */
  load: number;
  reelSpeed: number;
  isReeling: boolean;
  canvasWidth: number;
  canvasHeight: number;
  deltaTime: number;
  isPositionAllowed?: (x: number, y: number) => boolean;
}

/** Speed of the reel against this fish, px/s at the reference height. */
export function getPullSpeed(
  reelSpeed: number,
  load: number,
  stamina: number,
): number {
  const slowdown =
    1 +
    REELING_PHYSICS.loadSlowdown *
      Math.pow(load, REELING_PHYSICS.loadSlowdownExponent);
  const tired = 1 + REELING_PHYSICS.tiredPullBonus * (1 - stamina);

  return Math.max(
    REELING_PHYSICS.minPullSpeed,
    (reelSpeed * REELING_PHYSICS.pullSpeedScale * tired) / slowdown,
  );
}

/** Its own speed in the water, px/s at the reference height. */
function getSwimSpeed(
  { stamina, drive, drivenBy }: IFightState,
  { mobility, aggression }: IFishSpeciesConfig['behavior'],
  strength: number,
): number {
  const { swim, speed, tired, bySize } = FIGHT;
  const calm =
    (swim.base + swim.mobility * mobility) * mix([tired.swim, 1], stamina);
  if (!drivenBy) return calm;

  const full =
    (speed.base + speed.mobility * mobility + speed.aggression * aggression) *
    mix(bySize.speed, strength) *
    FIGHT.moves[drivenBy].speed;
  return mix([calm, full], drive);
}

/** From one direction to another by the short way, radians. */
const getTurn = (from: number, to: number): number =>
  Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** The way closest to the aim that has open water ahead. */
function findWay(
  { aim, heading }: IFightState,
  isOpen: (angle: number) => boolean,
): number {
  if (isOpen(aim)) return aim;
  for (let turn = Math.PI / 8; turn <= Math.PI; turn += Math.PI / 8) {
    const [way] = [aim + turn, aim - turn]
      .filter(isOpen)
      .sort(
        (a, b) => Math.abs(getTurn(heading, a)) - Math.abs(getTurn(heading, b)),
      );
    if (way !== undefined) return way;
  }
  return aim;
}

/** One step of the fight: the reel pulls to the shore, the fish swims. */
export function moveFish(fish: Fish, params: IMoveFishParams): void {
  const { strength, load, canvasWidth, canvasHeight, deltaTime } = params;
  const { fight, position } = fish;

  const scale = canvasHeight / REELING_PHYSICS.referenceHeight;
  const step = deltaTime * scale;
  // The far water is drawn smaller: the same way is shorter there.
  const perspective = position.y / canvasHeight;

  const isAllowed = params.isPositionAllowed ?? (() => true);
  const ahead = FIGHT.lookAhead * scale * perspective;
  const isOpen = (angle: number): boolean => {
    const x = position.x + Math.cos(angle) * ahead;
    const y = position.y + Math.sin(angle) * ahead * FIGHT.foreshortening;
    return y <= canvasHeight * (1 - FIGHT.shoreMargin) && isAllowed(x, y);
  };
  const { turn, dashTurn } = FIGHT.bySize;
  // With its nose to the bank it turns at once, or it would stand there.
  const haste = isOpen(fight.heading) ? fight.drive : 1;
  const maxTurn =
    mix([mix(turn, strength), mix(dashTurn, strength)], haste) * deltaTime;
  const left = getTurn(fight.heading, findWay(fight, isOpen));
  fight.heading += Math.max(-maxTurn, Math.min(maxTurn, left));

  const speed = fish.isTrash
    ? 0
    : getSwimSpeed(fight, fish.config.behavior, strength) * perspective;
  const vx = Math.cos(fight.heading) * speed;
  let vy = Math.sin(fight.heading) * speed * FIGHT.foreshortening;
  if (vy < 0) {
    // A held line stops a swimming fish and slows a dashing one down.
    vy *= 1 - mix([1, FIGHT.heldShare], fight.drive) * fight.reelPower;
  }

  const pull =
    fight.reelPower *
    getPullSpeed(params.reelSpeed, load, fight.stamina) *
    (1 -
      getRunPower(fight) * FIGHT.runPullLoss +
      getSlackPower(fight) * FIGHT.chargePullGain);
  vy += pull;

  const nextX = Math.max(0, Math.min(canvasWidth, position.x + vx * step));
  const nextY = Math.max(0, Math.min(canvasHeight, position.y + vy * step));

  if (isAllowed(nextX, nextY)) {
    position.x = nextX;
    position.y = nextY;
  } else if (isAllowed(position.x, nextY)) {
    position.y = nextY;
  } else if (isAllowed(nextX, position.y) && pull === 0) {
    position.x = nextX;
  } else if (pull > 0) {
    // The bank is in the way (the river's is on the left): slide along it.
    const slideX = position.x + pull * 1.5 * step;
    if (isAllowed(slideX, nextY)) {
      position.x = slideX;
      position.y = nextY;
    } else if (isAllowed(slideX, position.y)) {
      position.x = slideX;
    }
  }
}
