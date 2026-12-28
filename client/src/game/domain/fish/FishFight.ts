import type { IFightStyle, IFishSpeciesConfig, IRigFeel } from '@/common/types';

import { mix } from '@/game/utils/MathUtils';
import { randomIn } from '@/game/utils/random';

import { FIGHT, FIGHT_STYLES, REELING_PHYSICS } from '@/common/configs/game';

type StrongMoveType = keyof typeof FIGHT.moves;

const AWAY = -Math.PI / 2;
const TO_SHORE = Math.PI / 2;

export interface IFightState {
  elapsed: number;
  stamina: number;
  isResting: boolean;
  rests: number;
  move: 'swim' | StrongMoveType;
  timer: number;
  drive: number;
  drivenBy: StrongMoveType | null;
  heading: number;
  aim: number;
  tackTimer: number;
  boltTimer: number;
  reelPower: number;
  /** The second part of the fight has begun, and there is no way back. */
  isChanged: boolean;
}

interface IFightParams {
  species: Pick<IFishSpeciesConfig, 'behavior' | 'fightStyle'>;
  feel: IRigFeel;
  strength: number;
  shoreDistance: number;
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
  isChanged: false,
});

export function getFightStyle(
  { isChanged }: IFightState,
  { fightStyle }: Pick<IFishSpeciesConfig, 'fightStyle'>,
): IFightStyle {
  const character = FIGHT_STYLES[fightStyle];
  return (isChanged && character.change?.style) || character;
}

export function getStrength(weight: number): number {
  const { weakestKg, tenfolds } = FIGHT.strength;
  return clamp01(Math.log10(weight / weakestKg) / tenfolds);
}

export const getLoad = (strength: number, tackleShare: number): number =>
  Math.max(tackleShare, FIGHT.load.base + FIGHT.load.byStrength * strength);

export const isTakingLine = ({ move }: IFightState): boolean =>
  move !== 'swim' && move !== 'charge';

export const getRunPower = ({
  drive,
  drivenBy,
  elapsed,
}: IFightState): number => {
  if (!drivenBy) return 0;
  const { depth, perSec } = FIGHT.surge;
  const wave = (1 + Math.sin(elapsed * perSec * Math.PI * 2)) / 2;
  return drive * FIGHT.moves[drivenBy].pull * (1 - depth * wave);
};

export const getSlackPower = ({ drive, drivenBy }: IFightState): number =>
  drivenBy === 'charge' ? drive : 0;

export const getWeariness = ({ rests }: IFightState, min: number): number =>
  Math.max(min, Math.pow(FIGHT.weariness.perRest, rests));

export function getHeading({ drive, reelPower, heading }: IFightState): number {
  if (drive > 0.25 || reelPower < 0.3) return heading;
  return TO_SHORE - Math.cos(heading) * 0.6;
}

const aimAside = (isRight: boolean, lean: number): number =>
  AWAY + (isRight ? 1 : -1) * (1 - lean) * (Math.PI / 2);

function pickAim(move: StrongMoveType, sidePlace: number): number {
  switch (move) {
    case 'run':
      return AWAY + (Math.random() - 0.5) * Math.PI * 0.45;
    case 'charge':
      return TO_SHORE + (Math.random() - 0.5) * Math.PI * 0.4;
    case 'sweep': {
      const isRight = Math.random() < 0.95 - sidePlace * 0.9;
      return aimAside(isRight, randomIn([-0.15, 0.3]));
    }
  }
}

function pickMove(fight: IFightState, params: IFightParams): StrongMoveType {
  const { aggression, fear, curiosity } = params.species.behavior;
  const style = getFightStyle(fight, params.species);
  const { run, sweep, charge } = FIGHT.moveChance;
  const canCharge = params.shoreDistance > FIGHT.chargeMinDistance;
  const chances: [StrongMoveType, number][] = [
    ['run', run.base + run.aggression * aggression],
    ['sweep', sweep.base + sweep.fear * fear],
    ['charge', canCharge ? charge.base + charge.curiosity * curiosity : 0],
  ];
  const weights = chances.map(
    ([move, chance]) =>
      chance *
      params.feel.moves[move] *
      style.moves[move] *
      (move === fight.drivenBy ? FIGHT.repeatChance : 1),
  );

  let roll = Math.random() * weights.reduce((sum, weight) => sum + weight, 0);
  const index = weights.findIndex((weight) => (roll -= weight) <= 0);
  return (chances[index] ?? chances[0])[0];
}

function startMove(
  fight: IFightState,
  move: StrongMoveType,
  { species, feel, strength, sidePlace }: IFightParams,
): void {
  const { sec, perStrength } = FIGHT.moves[move];
  const { moveSec } = getFightStyle(fight, species);
  fight.move = move;
  fight.drivenBy = move;
  fight.timer =
    (randomIn(sec) + perStrength * strength) * feel.moveSec * moveSec;
  fight.aim = pickAim(move, sidePlace);
  fight.drive *= 0.3;
}

function endMove(fight: IFightState, params: IFightParams): void {
  const { aggression } = params.species.behavior;
  const { comboChance, pause } = FIGHT;
  const style = getFightStyle(fight, params.species);
  const combo =
    mix([comboChance.calm, comboChance.aggressive], aggression) * style.combo;
  if (!fight.isResting && Math.random() < combo) {
    startMove(fight, pickMove(fight, params), params);
    return;
  }
  fight.move = 'swim';
  fight.tackTimer = 0;
  fight.timer =
    (mix([pause.calm, pause.aggressive], aggression) +
      Math.random() * pause.range) *
    params.feel.pause *
    style.pause;
}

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

function updateTack(
  fight: IFightState,
  { shoreDistance, deltaTime }: IFightParams,
): void {
  if (fight.move !== 'swim') return;
  fight.tackTimer -= deltaTime;
  if (fight.tackTimer > 0) return;

  fight.tackTimer = randomIn(FIGHT.swim.tackSec);
  const wasRight = Math.cos(fight.aim) > 0;
  const lean = randomIn(shoreDistance > 0.75 ? [-0.3, 0.2] : [0.1, 0.65]);
  fight.aim = aimAside(Math.random() < 0.8 ? !wasRight : wasRight, lean);
}

function updateStamina(
  fight: IFightState,
  { species, strength, isReeling, deltaTime }: IFightParams,
): void {
  const { base, byStrength } = FIGHT.staminaSec;
  const { cost } = getFightStyle(fight, species);
  const loss = cost / (base + byStrength * strength);

  let change: number = FIGHT.staminaRestGain;
  if (fight.move !== 'swim') {
    const held = isReeling && isTakingLine(fight) ? FIGHT.heldRunCost : 1;
    change = -loss * FIGHT.moves[fight.move].cost * held;
  } else if (fight.isResting)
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

function updateChange(
  fight: IFightState,
  { species, shoreDistance }: IFightParams,
): void {
  const { change } = FIGHT_STYLES[species.fightStyle];
  if (!change || fight.isChanged) return;
  const left = change.when === 'atShore' ? shoreDistance : fight.stamina;
  if (left > change.at) return;
  fight.isChanged = true;
  if (fight.move === 'swim') {
    fight.timer = Math.min(fight.timer, FIGHT.secondWindPause[1]);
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
  if (isTrash) return;

  updateChange(fight, params);
  updateMove(fight, params);
  updateTack(fight, params);

  const vigour =
    mix([FIGHT.tired.drive, 1], fight.stamina) *
    getWeariness(fight, FIGHT.weariness.min) *
    getFightStyle(fight, params.species).vigour;
  fight.drive = approach(
    fight.drive,
    fight.move === 'swim' ? 0 : vigour,
    mix(FIGHT.bySize.ramp, strength) * deltaTime,
  );

  updateStamina(fight, params);
}
