/** TypeScript leaves `lock` out: Safari does not have it. */
type LockableOrientation = ScreenOrientation & {
  lock?: (orientation: 'landscape') => Promise<void>;
};

const getOrientation = (): LockableOrientation | undefined =>
  window.screen.orientation;

/** An iPhone has neither the full screen nor the lock of the orientation. */
export const canTurnScreen = (): boolean =>
  !!document.fullscreenEnabled && !!getOrientation()?.lock;

/**
 * Turns the screen sideways, even if the phone itself is told not to rotate.
 * The browser allows it in full screen only, and only right after a tap.
 */
export const turnScreen = async (): Promise<void> => {
  if (!document.fullscreenElement) {
    await document.documentElement.requestFullscreen();
  }
  await getOrientation()?.lock?.('landscape');
};
