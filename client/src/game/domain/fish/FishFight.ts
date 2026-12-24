import type { IFishSpeciesConfig } from '@/common/types';

import { mix } from '@/game/utils/MathUtils';
import { randomIn } from '@/game/utils/random';

import { FIGHT, REELING_PHYSICS } from '@/common/configs/game';

type StrongMoveType = keyof typeof FIGHT.moves;

/** Directions, radians. */
const AWAY = -Math.PI / 2;
const TO_SHORE = Math.PI / 2;

/**
 * How a hooked fish fights: it swims about, makes a strong move, gets tired,
 * rests and starts again. The player gives line when it pulls, takes it in when
 * it turns back and reels in between.
 */
export interface IFightState {
  /** Seconds since the hook-up. */
  elapsed: number;
  /** 1 – fresh, 0 – tired out: no strong moves until it has rested. */
  stamina: number;
  isResting: boolean;
  /** How many times it has been tired out. */
  rests: number;
  move: 'swim' | StrongMoveType;
  /** Seconds left of the move; of a swim – until the next strong move. */
  timer: number;
  /** 0–1: how hard it goes. It builds up, so a move is felt before its peak. */
  drive: number;
  /** The move that `drive` belongs to: it fades out after the move is over. */
  drivenBy: StrongMoveType | null;
  /** Where it swims, radians; it turns to `aim` little by little. */
  heading: number;
  aim: number;
  /** Seconds until a swimming fish goes to the other side. */
  tackTimer: number;
  /** Seconds until it can dash away from the shore again. */
  boltTimer: number;
  /** 0–1, follows the player's reeling: the reel has weight. */
  reelPower: number;
}

interface IFightParams {
  behavior: IFishSpeciesConfig['behavior'];
  /** 0–1, see `getStrength`. */
  strength: number;
  /** 1 – the far edge of the water, 0 – the shore. */
  shoreDistance: number;
  /** 0 – the left edge of the water, 1 – the right one. */
  sidePlace: number;
  isReeling: boolean;
  isTrash: boolean;
  deltaTime: number;
}

const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));

const approach = (value: number, target: number, step: number): number =>
  value < target
    ? Math.min(target, value + step)
    : Math.max(target, value - step);

export const createFight = (): IFightState => ({
  elapsed: 0,
  stamina: 1,
  isResting: false,
  rests: 0,
  move: 'swim',
  timer: randomIn(FIGHT.firstPause),
  drive: 0,
  drivenBy: null,
  heading: AWAY,
  aim: AWAY,
  tackTimer: 0,
  boltTimer: 0,
  reelPower: 0,
});

/** Strength of a fish by its weight alone, 0–1. */
export function getStrength(weight: number): number {
  const { weakestKg, tenfolds } = FIGHT.strength;
  return clamp01(Math.log10(weight / weakestKg) / tenfolds);
}

/**
 * How hard the fish is on the line; above 1 it is too heavy for the tackle.
 * `tackleShare` is its weight against the weakest piece.
 */
export const getLoad = (strength: number, tackleShare: number): number =>
  Math.max(tackleShare, FIGHT.load.base + FIGHT.load.byStrength * strength);

/** The fish takes line in every strong move but one: back to the angler. */
export const isTakingLine = ({ move }: IFightState): boolean =>
  move !== 'swim' && move !== 'charge';

/** 0–1: how hard the fish pulls the line. */
export const getRunPower = ({ drive, drivenBy }: IFightState): number =>
  drivenBy ? drive * FIGHT.moves[drivenBy].pull : 0;

/** 0–1: how fast it swims to the angler and leaves the line hanging. */
export const getSlackPower = ({ drive, drivenBy }: IFightState): number =>
  drivenBy === 'charge' ? drive : 0;

/** Where the fish looks, radians. */
export function getHeading({ drive, reelPower, heading }: IFightState): number {
  if (drive > 0.25 || reelPower < 0.3) return heading;
  // The line turns the head to the angler, but it still goes from side to side.
  return TO_SHORE - Math.cos(heading) * 0.6;
}

/** `lean` goes from the pure side (0) to straight away from the shore (1). */
const aimAside = (isRight: boolean, lean: number): number =>
  AWAY + (isRight ? 1 : -1) * (1 - lean) * (Math.PI / 2);

function pickAim(move: StrongMoveType, sidePlace: number): number {
  switch (move) {
    case 'run':
      return AWAY + (Math.random() - 0.5) * Math.PI * 0.45;
    case 'charge':
      return TO_SHORE + (Math.random() - 0.5) * Math.PI * 0.4;
    case 'sweep': {
      // To the side where there is more room, but not always.
      const isRight = Math.random() < 0.95 - sidePlace * 0.9;
      return aimAside(isRight, randomIn([-0.15, 0.3]));
    }
  }
}

function pickMove(fight: IFightState, params: IFightParams): StrongMoveType {
  const { aggression, fear, curiosity } = params.behavior;
  const { run, sweep, charge } = FIGHT.moveChance;
  const canCharge = params.shoreDistance > FIGHT.chargeMinDistance;
  const chances: [StrongMoveType, number][] = [
    ['run', run.base + run.aggression * aggression],
    ['sweep', sweep.base + sweep.fear * fear],
    ['charge', canCharge ? charge.base + charge.curiosity * curiosity : 0],
  ];
  const weights = chances.map(([move, chance]) =>
    move === fight.drivenBy ? chance * FIGHT.repeatChance : chance,
  );

  let roll = Math.random() * weights.reduce((sum, weight) => sum + weight, 0);
  const index = weights.findIndex((weight) => (roll -= weight) <= 0);
  return (chances[index] ?? chances[0])[0];
}

function startMove(
  fight: IFightState,
  move: StrongMoveType,
  { strength, sidePlace }: IFightParams,
): void {
  const { sec, perStrength } = FIGHT.moves[move];
  fight.move = move;
  fight.drivenBy = move;
  fight.timer = randomIn(sec) + perStrength * strength;
  fight.aim = pickAim(move, sidePlace);
  // Straight out of another move: it slows down to turn.
  fight.drive *= 0.3;
}

function endMove(fight: IFightState, params: IFightParams): void {
  const { aggression } = params.behavior;
  const { comboChance, pause } = FIGHT;
  const combo = mix([comboChance.calm, comboChance.aggressive], aggression);
  if (!fight.isResting && Math.random() < combo) {
    startMove(fight, pickMove(fight, params), params);
    return;
  }
  fight.move = 'swim';
  fight.tackTimer = 0;
  fight.timer =
    mix([pause.calm, pause.aggressive], aggression) +
    Math.random() * pause.range;
}

/** Close to the shore a fish that still has strength dashes away from it. */
function shouldBolt(fight: IFightState, params: IFightParams): boolean {
  const { distance, minStamina, minStrength } = FIGHT.bolt;
  return (
    fight.boltTimer <= 0 &&
    (fight.move === 'swim' || fight.move === 'sweep') &&
    !fight.isResting &&
    fight.stamina > minStamina &&
    params.strength >= minStrength &&
    params.shoreDistance < distance
  );
}

function updateMove(fight: IFightState, params: IFightParams): void {
  const { strength, shoreDistance, deltaTime } = params;
  fight.timer -= deltaTime;
  fight.boltTimer -= deltaTime;

  if (shouldBolt(fight, params)) {
    startMove(fight, 'run', params);
    fight.boltTimer = fight.timer + FIGHT.bolt.pauseSec;
    return;
  }

  if (fight.move === 'swim') {
    const canMove = !fight.isResting && strength >= FIGHT.minMoveStrength;
    if (canMove && fight.timer <= 0) {
      startMove(fight, pickMove(fight, params), params);
    }
    return;
  }

  const isOver =
    fight.timer <= 0 ||
    fight.isResting ||
    (fight.move === 'charge' && shoreDistance < FIGHT.chargeEndDistance);
  if (isOver) endMove(fight, params);
}

/** Between the strong moves it tacks from side to side. */
function updateTack(
  fight: IFightState,
  { shoreDistance, deltaTime }: IFightParams,
): void {
  if (fight.move !== 'swim') return;
  fight.tackTimer -= deltaTime;
  if (fight.tackTimer > 0) return;

  fight.tackTimer = randomIn(FIGHT.swim.tackSec);
  const wasRight = Math.cos(fight.aim) > 0;
  // Far from the shore it turns back in wide arcs instead of leaving.
  const lean = randomIn(shoreDistance > 0.75 ? [-0.3, 0.2] : [0.1, 0.65]);
  fight.aim = aimAside(Math.random() < 0.8 ? !wasRight : wasRight, lean);
}

function updateStamina(
  fight: IFightState,
  { strength, isReeling, deltaTime }: IFightParams,
): void {
  const { base, byStrength } = FIGHT.staminaSec;
  const loss = 1 / (base + byStrength * strength);

  let change: number = FIGHT.staminaRestGain;
  if (fight.move !== 'swim') change = -loss * FIGHT.moves[fight.move].cost;
  else if (fight.isResting)
    change = FIGHT.secondWindGain[isReeling ? 'reeled' : 'free'];
  else if (isReeling) change = -loss;

  fight.stamina = clamp01(fight.stamina + change * deltaTime);

  if (fight.stamina === 0 && !fight.isResting) {
    fight.isResting = true;
    fight.rests++;
  } else if (fight.isResting && fight.stamina >= FIGHT.secondWind) {
    fight.isResting = false;
    fight.timer = randomIn(FIGHT.secondWindPause);
  }
}

export function updateFight(fight: IFightState, params: IFightParams): void {
  const { strength, isReeling, isTrash, deltaTime } = params;
  fight.elapsed += deltaTime;

  const spinSec = isReeling
    ? REELING_PHYSICS.reelSpinUpSec
    : REELING_PHYSICS.reelSpinDownSec;
  fight.reelPower = approach(
    fight.reelPower,
    isReeling ? 1 : 0,
    deltaTime / spinSec,
  );
  // An old boot does not fight.
  if (isTrash) return;

  updateMove(fight, params);
  updateTack(fight, params);

  const { perRest, min } = FIGHT.weariness;
  const vigour =
    mix([FIGHT.tired.drive, 1], fight.stamina) *
    Math.max(min, Math.pow(perRest, fight.rests));
  fight.drive = approach(
    fight.drive,
    fight.move === 'swim' ? 0 : vigour,
    mix(FIGHT.bySize.ramp, strength) * deltaTime,
  );

  updateStamina(fight, params);
}
