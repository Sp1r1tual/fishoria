import { LURE_STRIKE } from '@/common/configs/game';

/** How the player turns the reel: the last pull, the last rest and now. */
export class ReelRhythm {
  /** Seconds since the reel was last started or stopped. */
  public stretchSec = 0;
  private lastSec = { pull: Infinity, rest: Infinity };
  private isReeling = false;

  public turn(isReeling: boolean): void {
    if (isReeling === this.isReeling) return;
    this.lastSec[this.isReeling ? 'pull' : 'rest'] = this.stretchSec;
    this.isReeling = isReeling;
    this.stretchSec = 0;
  }

  public pass(deltaTime: number): void {
    this.stretchSec += deltaTime;
  }

  /** Short jerks one after another: a press among them means nothing yet. */
  public get isTwitching(): boolean {
    const { pull, rest } = this.lastSec;
    return Math.max(pull, rest, this.stretchSec) <= LURE_STRIKE.twitchSec;
  }
}
