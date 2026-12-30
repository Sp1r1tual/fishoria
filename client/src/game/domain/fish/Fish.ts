import type { IFishSpeciesConfig, FishStateType } from '@/common/types';

import { createFight, type IFightState } from './FishFight';
import { FISH_STATES } from './FishState';

import { FISH_AI, CATCH_RESULT } from '@/common/configs/game';

export class Fish {
  config: IFishSpeciesConfig;
  position: { x: number; y: number };
  state: FishStateType;
  depth: number = 0;
  weight: number = 0;
  stateTimer: number = 0;
  isTrash: boolean = false;

  biteTimeout: number =
    FISH_AI.biteTimeoutBase + Math.random() * FISH_AI.biteTimeoutRange;

  fight: IFightState = createFight();

  private pull = { x: 0, y: 0, leftSec: 0 };

  nibblesDone: number = 0;
  targetNibbles: number = 1;

  constructor(config: IFishSpeciesConfig, x: number, y: number) {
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

  /** Where the fish drags the bait until the strike. */
  dragBait(deltaTime: number): { x: number; y: number } {
    this.pull.leftSec -= deltaTime;
    if (this.pull.leftSec <= 0) {
      const isPulling = Math.random() < 0.75;
      const speed = isPulling ? 15 + Math.random() * 20 : 0;
      const angle = Math.random() * Math.PI * 2;
      this.pull = {
        x: Math.cos(angle) * speed,
        y: Math.sin(angle) * speed * 0.3,
        leftSec: 0.8 + Math.random() * 1.2,
      };
    }
    return {
      x: this.position.x + this.pull.x * deltaTime,
      y: this.position.y + this.pull.y * deltaTime,
    };
  }

  setState(state: FishStateType): void {
    this.state = state;
    this.stateTimer = 0;
  }
}
