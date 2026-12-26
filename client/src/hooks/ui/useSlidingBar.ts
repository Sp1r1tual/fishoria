import { useEffect, useRef, useState } from 'react';

/** Smaller moves are a trembling finger and not a decision. */
const MIN_MOVE = 6;

/** What is left above the bar when the list is back at its beginning. */
const START_AIR = 10;

const findScroller = (from: HTMLElement): HTMLElement | null => {
  for (let el = from.parentElement; el; el = el.parentElement) {
    if (el === document.body) return null;
    if (/auto|scroll/.test(getComputedStyle(el).overflowY)) return el;
  }
  return null;
};

/**
 * - `resting`: at its place, moves together with the page;
 * - `away`: waits above the edge of the screen;
 * - `shown`: has slid in over the list;
 * - `leaving`: slides out again.
 */
type SlidingBarState = 'resting' | 'away' | 'shown' | 'leaving';

/**
 * A bar that goes away with the page on the way down and slides back at the
 * first move up. Works on a page and in a window that scrolls.
 *
 * `startRef` goes on an empty element right above the bar: it is the place
 * where the list begins.
 */
export function useSlidingBar() {
  const startRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<SlidingBarState>('resting');

  useEffect(() => {
    const start = startRef.current;
    const bar = barRef.current;
    if (!start || !bar) return;

    const scroller = findScroller(start);
    const target = scroller ?? window;

    // iOS stretches the page past its ends: that is not scrolling.
    const getTop = () => {
      const el = scroller ?? document.documentElement;
      return Math.min(
        Math.max(el.scrollTop, 0),
        el.scrollHeight - el.clientHeight,
      );
    };

    let last = getTop();
    const handleScroll = () => {
      const top = getTop();
      const edge = scroller?.getBoundingClientRect().top ?? 0;
      const place = start.getBoundingClientRect().top - edge;
      const stickyTop = parseFloat(getComputedStyle(bar).top) || 0;
      const isUp = top < last;
      const isMove = Math.abs(top - last) >= MIN_MOVE;
      if (isMove) last = top;

      setState((prev) => {
        // It sticks only when it is out of sight: the list never runs into it.
        if (prev === 'resting') {
          return place < -bar.offsetHeight - stickyTop ? 'away' : prev;
        }
        if (place >= stickyTop) return 'resting';
        if (!isMove) return prev;
        if (isUp) return 'shown';
        return prev === 'shown' ? 'leaving' : prev;
      });
    };

    target.addEventListener('scroll', handleScroll, { passive: true });
    return () => target.removeEventListener('scroll', handleScroll);
  }, []);

  /** Back to the beginning of the list, if it is already out of sight. */
  const goToStart = () => {
    const start = startRef.current;
    if (!start || state === 'resting') return;

    // Not scrollIntoView: it also moves the window around the list, and the
    // bar goes under the header.
    const scroller = findScroller(start);
    const edge = scroller?.getBoundingClientRect().top ?? 0;
    const place = start.getBoundingClientRect().top - edge;
    (scroller ?? window).scrollBy({ top: place - START_AIR });
  };

  return { startRef, barRef, state, goToStart };
}
