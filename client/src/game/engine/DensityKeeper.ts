/** Below 48 frames a second the picture is seen to jerk. */
const SLOW_FRAME_MS = 21;
/** Longer than this it is a pause, not a slow frame. */
const PAUSE_MS = 250;
/** The first frames load pictures and tell nothing about the device. */
const SKIPPED_FRAMES = 60;
const MEASURED_FRAMES = 90;

const STEP = 0.8;
const LOWEST_SHARE = 0.5;
/** A step has to make the frames at least so much shorter. */
const WORTH = 0.93;

/**
 * Finds the density of the picture that the device can keep up with. When
 * fewer pixels do not help, something else is slow: a saving mode holds the
 * browser at 30 frames, for one. Then the picture is sharp again, for good.
 */
export class DensityKeeper {
  private share = 1;
  private frames = 0;
  private totalMs = 0;
  private averageBefore: number | null = null;
  private isSettled = false;

  /** Returns the new share of the full density when it has to change. */
  measure(frameMs: number): number | null {
    if (this.isSettled || frameMs > PAUSE_MS) return null;
    this.frames++;
    if (this.frames <= SKIPPED_FRAMES) return null;
    this.totalMs += frameMs;
    if (this.frames < SKIPPED_FRAMES + MEASURED_FRAMES) return null;

    const average = this.totalMs / MEASURED_FRAMES;
    this.frames = 0;
    this.totalMs = 0;

    if (this.averageBefore && average > this.averageBefore * WORTH) {
      this.isSettled = true;
      this.share /= STEP;
      return this.share;
    }
    this.averageBefore = null;
    if (average <= SLOW_FRAME_MS || this.share * STEP < LOWEST_SHARE) {
      return null;
    }
    this.averageBefore = average;
    this.share *= STEP;
    return this.share;
  }
}
