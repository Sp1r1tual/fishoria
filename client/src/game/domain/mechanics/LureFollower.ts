import type {
  IRetrieveStyle,
  LureTypeType,
  RetrieveSpeedType,
} from '@/common/types';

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
  isOnBottom?: boolean;
  lureType?: LureTypeType;
}

export const getRetrieveStyles = (speciesId: string): IRetrieveStyle[] =>
  FISH_SPECIES[speciesId]?.retrieves ?? [LURE_FOLLOW.usualStyle];

/** How well the speed and the lure suit such a retrieve, 0..1. */
export const getStyleFit = (
  { rhythm, speed: liked }: IRetrieveStyle,
  speed: RetrieveSpeedType,
  lureType?: LureTypeType,
): number => {
  const steps = Math.abs(SPEEDS.indexOf(liked) - SPEEDS.indexOf(speed));
  const lures = LURE_FOLLOW.lureFit[rhythm];
  return LURE_FOLLOW.speedFit[steps] * ((lureType && lures?.[lureType]) ?? 1);
};

/** What the fish thinks of the retrieve as one of those it likes. */
class StyleInterest {
  public lostReason: LostInterestType | null = null;
  public rate = 0;
  public interest: number;
  public readonly style: IRetrieveStyle;

  private isMoving: boolean | null = null;
  /** The fish came in the middle of this stretch and cannot judge it. */
  private isFirstStretch = true;
  private stretchSec = 0;

  constructor(style: IRetrieveStyle, interest: number) {
    this.style = style;
    this.interest = interest;
  }

  update(params: IFollowParams, caution: number): void {
    if (this.interest === 0) return;
    const { deltaTime, isMoving } = params;
    if (isMoving !== this.isMoving) this.turn(isMoving, caution);
    this.stretchSec += deltaTime;

    this.rate = this.getRate(params);
    const change = this.rate < 0 ? this.rate * caution : this.rate;
    this.interest += change * deltaTime;
    this.interest = Math.max(0, Math.min(1, this.interest));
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
  private getRate(params: IFollowParams): number {
    const { isMoving, speed } = params;
    const { rhythms, tooLong, outOfReach, offBottom, wrongSpeed } = LURE_FOLLOW;
    const { rhythm, speed: liked } = this.style;
    if (!params.isInReach) {
      this.lostReason = 'lureDepth';
      return -outOfReach;
    }

    const { move, pause, gain } = rhythms[rhythm];
    const [, most] = isMoving ? move : pause;
    if (this.stretchSec > most) {
      this.lostReason = isMoving ? 'lureLongReel' : 'lureLongPause';
      return -tooLong;
    }

    const fit = getStyleFit(this.style, speed, params.lureType);
    const rate =
      gain[isMoving ? 'move' : 'pause'] * fit - wrongSpeed * (1 - fit);
    if (rate < 0) {
      this.lostReason =
        SPEEDS.indexOf(speed) < SPEEDS.indexOf(liked)
          ? 'lureFaster'
          : 'lureSlower';
    } else if (rhythm === 'drag' && !params.isOnBottom) {
      this.lostReason = 'lureDepth';
      return -offBottom;
    }
    return rate;
  }
}

/** A predator behind the lure: it strikes or turns back. */
export class LureFollower {
  public state: 'following' | 'attacking' | 'lost' = 'following';
  public readonly speciesId: string;
  public lostReason: LostInterestType | null = null;

  private readonly styles: StyleInterest[];

  constructor(speciesId: string, interest?: number) {
    this.speciesId = speciesId;
    const { min, range } = LURE_FOLLOW.initialInterest;
    const initial = interest ?? min + Math.random() * range;
    this.styles = getRetrieveStyles(speciesId)
      .filter(({ share = 1 }) => share === 1 || Math.random() < share)
      .map((style) => new StyleInterest(style, initial));
  }

  /** The fish judges by the retrieve that is most to its taste. */
  private get keenest(): StyleInterest {
    return this.styles.reduce((best, next) =>
      next.interest > best.interest ? next : best,
    );
  }

  get interest(): number {
    return this.keenest.interest;
  }

  update(params: IFollowParams): void {
    const { aggression, fear } = FISH_SPECIES[this.speciesId].behavior;
    const caution = 0.7 + 0.6 * fear;

    const last = this.keenest;
    for (const style of this.styles) style.update(params, caution);

    const { style, interest, rate } = this.keenest;
    if (interest === 0) {
      this.lostReason = last.lostReason;
      this.state = 'lost';
      return;
    }
    if (rate < 0 || interest < LURE_FOLLOW.strikeInterest) return;

    const { strike } = LURE_FOLLOW.rhythms[style.rhythm];
    const chance =
      strike[params.isMoving ? 'move' : 'pause'] * (0.4 + 0.8 * aggression);
    if (Math.random() < chance * params.deltaTime) this.state = 'attacking';
  }
}
