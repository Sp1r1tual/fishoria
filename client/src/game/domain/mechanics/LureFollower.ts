import type { IRetrieveStyle, RetrieveSpeedType } from '@/common/types';

import { FISH_SPECIES, LURE_FOLLOW } from '@/common/configs/game';

const SPEEDS: RetrieveSpeedType[] = ['slow', 'normal', 'fast'];

export type LostInterestType =
  | 'lureDepth'
  | 'lureFaster'
  | 'lureSlower'
  | 'lureLongReel'
  | 'lureLongPause'
  | 'lureHasty';

interface IFollowParams {
  deltaTime: number;
  isMoving: boolean;
  speed: RetrieveSpeedType;
  isInReach: boolean;
}

export const getRetrieveStyle = (speciesId: string): IRetrieveStyle =>
  FISH_SPECIES[speciesId]?.retrieve ?? LURE_FOLLOW.usualStyle;

/** How well the speed suits the fish, 0..1. */
export const getSpeedFit = (
  { speed: liked }: IRetrieveStyle,
  speed: RetrieveSpeedType,
): number =>
  LURE_FOLLOW.speedFit[Math.abs(SPEEDS.indexOf(liked) - SPEEDS.indexOf(speed))];

/** A predator behind the lure: it strikes or turns back. */
export class LureFollower {
  public interest: number;
  public state: 'following' | 'attacking' | 'lost' = 'following';
  public readonly speciesId: string;
  public lostReason: LostInterestType | null = null;

  private readonly style: IRetrieveStyle;
  private isMoving: boolean | null = null;
  /** The fish came in the middle of this stretch and cannot judge it. */
  private isFirstStretch = true;
  private stretchSec = 0;

  constructor(speciesId: string, interest?: number) {
    this.speciesId = speciesId;
    const { min, range } = LURE_FOLLOW.initialInterest;
    this.interest = interest ?? min + Math.random() * range;
    this.style = getRetrieveStyle(speciesId);
  }

  update(params: IFollowParams): void {
    const { deltaTime } = params;
    const { aggression, fear } = FISH_SPECIES[this.speciesId].behavior;
    const caution = 0.7 + 0.6 * fear;

    if (params.isMoving !== this.isMoving) {
      this.turn(params.isMoving, caution);
    }
    this.stretchSec += deltaTime;

    const rate = this.getRate(params);
    this.interest += (rate < 0 ? rate * caution : rate) * deltaTime;
    this.interest = Math.max(0, Math.min(1, this.interest));

    if (this.interest === 0) {
      this.state = 'lost';
      return;
    }
    if (rate < 0 || this.interest < LURE_FOLLOW.strikeInterest) return;

    const { strike } = LURE_FOLLOW.rhythms[this.style.rhythm];
    const chance =
      strike[params.isMoving ? 'move' : 'pause'] * (0.4 + 0.8 * aggression);
    if (Math.random() < chance * deltaTime) this.state = 'attacking';
  }

  private turn(isMoving: boolean, caution: number): void {
    const { move, pause } = LURE_FOLLOW.rhythms[this.style.rhythm];
    const [least] = this.isMoving ? move : pause;
    if (!this.isFirstStretch && this.stretchSec < least) {
      this.interest -= LURE_FOLLOW.hastyPenalty * caution;
      this.lostReason = 'lureHasty';
    }
    this.isFirstStretch = this.isMoving === null;
    this.isMoving = isMoving;
    this.stretchSec = 0;
  }

  /** Interest per second; the reason of the last loss is kept for a hint. */
  private getRate({ isMoving, speed, isInReach }: IFollowParams): number {
    const { rhythms, tooLong, outOfReach, wrongSpeed } = LURE_FOLLOW;
    if (!isInReach) {
      this.lostReason = 'lureDepth';
      return -outOfReach;
    }

    const { move, pause, gain } = rhythms[this.style.rhythm];
    const [, most] = isMoving ? move : pause;
    if (this.stretchSec > most) {
      this.lostReason = isMoving ? 'lureLongReel' : 'lureLongPause';
      return -tooLong;
    }

    const fit = getSpeedFit(this.style, speed);
    const rate =
      gain[isMoving ? 'move' : 'pause'] * fit - wrongSpeed * (1 - fit);
    if (rate < 0) {
      this.lostReason =
        SPEEDS.indexOf(speed) < SPEEDS.indexOf(this.style.speed)
          ? 'lureFaster'
          : 'lureSlower';
    }
    return rate;
  }
}
