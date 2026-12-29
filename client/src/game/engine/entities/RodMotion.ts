import { clamp01 } from '@/common/utils/math.util';

const GLIDE_PER_SEC = 12;
const TENSION_SPEED = 4;
const SLACK_SPEED = { tighten: 2.5, sinkOnFight: 1.2, sink: 0.2 };

interface IRodGoal {
  baseX: number;
  rodTension: number;
  lineSlack: number;
}

/** Leads the rod and the line to where they should be, without jerks. */
export class RodMotion {
  tension = 0;
  slack = 0.8;
  private placeX: number | null = null;

  get baseX(): number {
    return this.placeX ?? 0;
  }

  update(deltaTime: number, goal: IRodGoal, isFight: boolean): void {
    const share = 1 - Math.pow(0.001, deltaTime);
    this.tension +=
      (goal.rodTension - this.tension) * clamp01(share * TENSION_SPEED);

    const sinkSpeed = isFight ? SLACK_SPEED.sinkOnFight : SLACK_SPEED.sink;
    const slackSpeed =
      goal.lineSlack > this.slack ? sinkSpeed : SLACK_SPEED.tighten;
    this.slack += (goal.lineSlack - this.slack) * clamp01(share * slackSpeed);

    const shift = goal.baseX - (this.placeX ?? goal.baseX);
    this.placeX =
      Math.abs(shift) < 0.5
        ? goal.baseX
        : goal.baseX - shift * Math.exp(-deltaTime * GLIDE_PER_SEC);
  }

  /** On a screen of another size the rod stands in its new place at once. */
  forgetPlace(): void {
    this.placeX = null;
  }
}
