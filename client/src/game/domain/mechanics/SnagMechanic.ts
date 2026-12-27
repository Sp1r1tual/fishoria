import { SNAG } from '@/common/configs/game';

interface ISnagParams {
  rigType?: string;
  isOnBottom?: boolean;
  isMoving?: boolean;
  deltaTime: number;
}

export class SnagMechanic {
  private bottomSec = 0;

  /** Call it on every step: the lure settles on the bottom and gets clean. */
  public updateSpinningSnag({
    rigType,
    isOnBottom,
    isMoving,
    deltaTime,
  }: ISnagParams): boolean {
    if (rigType !== 'spinning') return false;

    if (!isOnBottom) {
      this.bottomSec = Math.max(
        0,
        this.bottomSec - deltaTime * SNAG.spinningDecayRate,
      );
      return false;
    }

    if (!isMoving) {
      this.bottomSec = Math.min(
        SNAG.spinningMaxRestSec,
        this.bottomSec + deltaTime,
      );
      return false;
    }

    const risk = Math.max(
      SNAG.spinningDragRisk,
      this.bottomSec * SNAG.spinningRisk,
    );
    this.bottomSec = Math.max(
      0,
      this.bottomSec - deltaTime * SNAG.spinningDecayRate,
    );
    if (Math.random() >= risk * deltaTime) return false;
    this.bottomSec = 0;
    return true;
  }

  public checkStaticSnag(
    rigType: string | undefined,
    isOnBottom: boolean,
  ): boolean {
    if (!isOnBottom) return false;

    if (rigType === 'float') {
      return Math.random() < SNAG.floatOnBottomSnagChance;
    }

    if (rigType === 'feeder') {
      return Math.random() < SNAG.feederOnBottomSnagChance;
    }

    return false;
  }

  public reset(): void {
    this.bottomSec = 0;
  }

  public getSnagProgress(): number {
    return this.bottomSec;
  }
}
