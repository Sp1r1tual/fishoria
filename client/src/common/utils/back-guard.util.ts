/*
 * The way back of a phone, a button or a swipe, knows only the addresses. A
 * lake and a window have none, so it would close the whole game. While there
 * is something of the kind to go back from, one more entry of the history lies
 * over the page: the way back takes it off, and works as Escape.
 */
const MARK = 'isBackGuard';

let holders = 0;
let isOnGuard = false;

const isGuard = (state: unknown): boolean =>
  !!(state as Record<string, unknown> | null)?.[MARK];

function putGuard(): void {
  isOnGuard = true;
  const { state } = window.history;
  // The router keeps its own things in the state: for it, it is the same page.
  if (!isGuard(state)) window.history.pushState({ ...state, [MARK]: true }, '');
}

function handlePop({ state }: PopStateEvent): void {
  const wasOnGuard = isOnGuard;
  isOnGuard = isGuard(state);
  if (!wasOnGuard || isOnGuard) return;

  if (holders === 0) {
    // A guard that nobody needs any more: the page under it is the same one.
    window.history.back();
    return;
  }
  // From the page and not from the window itself: there an open window would
  // not get it before the lake does.
  document.body.dispatchEvent(
    new KeyboardEvent('keydown', {
      key: 'Escape',
      bubbles: true,
      cancelable: true,
    }),
  );
  putGuard();
}

/** Until it is released, the way back works as Escape. */
export function holdBack(): () => void {
  window.addEventListener('popstate', handlePop);
  holders++;
  putGuard();
  let isHeld = true;
  return () => {
    if (isHeld) holders--;
    isHeld = false;
  };
}
