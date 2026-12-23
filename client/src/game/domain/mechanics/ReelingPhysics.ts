import type { Fish } from '@/game/domain/fish/Fish';
import { getCruise } from '@/game/domain/fish/FishFight';

import { FIGHT, REELING_PHYSICS } from '@/common/configs/game';

interface IMoveFishParams {
  /** Fish weight against the weakest piece of tackle. */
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

/** One step of the fight: the reel pulls to the shore, the fish runs. */
export function moveFish(fish: Fish, params: IMoveFishParams): void {
  const { load, isReeling, canvasWidth, canvasHeight, deltaTime } = params;
  const { fight, position } = fish;
  const { mobility, aggression } = fish.config.behavior;

  const scale = canvasHeight / REELING_PHYSICS.referenceHeight;
  const step = deltaTime * scale;

  const pull =
    fight.reelPower *
    getPullSpeed(params.reelSpeed, load, fight.stamina) *
    (1 - fight.runPower * FIGHT.runPullLoss);

  // The far water is drawn smaller: the same run is shorter there.
  const perspective = position.y / canvasHeight;
  const { base, ...traits } = FIGHT.runSpeed;
  const run =
    (base + mobility * traits.mobility + aggression * traits.aggression) *
    fight.runPower *
    perspective *
    (isReeling ? FIGHT.runSpeedAgainstReel : 1);

  // Between runs the fish swims on the line instead of hanging like a stone.
  const ease = fish.isTrash ? 0 : (1 - fight.runPower) * perspective;
  const cruise = getCruise(fight, mobility);

  const vx =
    Math.cos(fight.runAngle) * run * REELING_PHYSICS.sideMovementSpeedMult +
    cruise.x * ease;
  const vy = pull + Math.sin(fight.runAngle) * run + cruise.y * ease;

  const isAllowed = params.isPositionAllowed ?? (() => true);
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
