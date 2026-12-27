import type { IFishSpeciesConfig, FishStateType } from '@/common/types';

import { createFight, type IFightState } from './FishFight';
import { FISH_STATES } from './FishState';

import { FISH_AI, CATCH_RESULT } from '@/common/configs/game';

let _counter = 0;

export class Fish {
  id: string;
  config: IFishSpeciesConfig;
  position: { x: number; y: number };
  state: FishStateType;
  interestLevel: number = 0;
  depth: number = 0;
  weight: number = 0;
  stateTimer: number = 0;
  isTrash: boolean = false;

  biteTimeout: number =
    FISH_AI.biteTimeoutBase + Math.random() * FISH_AI.biteTimeoutRange;
  hasLostInterest: boolean = false;

  fight: IFightState = createFight();

  biteDriftX: number = 0;
  biteDriftY: number = 0;
  biteDriftTimer: number = 0;

  nibblesDone: number = 0;
  targetNibbles: number = 1;

  constructor(config: IFishSpeciesConfig, x: number, y: number) {
    this.id = `fish_${++_counter}_${config.id}`;
    this.config = config;
    this.position = { x, y };
    this.state = FISH_STATES.Idle;

    this.targetNibbles = Math.max(
      1,
      Math.floor(1.5 - config.behavior.aggression * 1.5 + Math.random() * 2.0),
    );
  }

  generateWeight(maxOfLake = Infinity): void {
    if (this.isTrash) {
      const { min, max } = CATCH_RESULT.trashWeight;
      this.weight = min + Math.random() * (max - min);
      return;
    }

    const { min, max } = this.config.weightRange;
    const { bigFishRarity } = CATCH_RESULT;
    const share =
      -Math.log(1 - Math.random() * (1 - Math.exp(-bigFishRarity))) /
      bigFishRarity;
    this.weight = min + share * (Math.min(max, maxOfLake) - min);
  }

  setState(state: FishStateType): void {
    this.state = state;
    this.stateTimer = 0;
  }
}
