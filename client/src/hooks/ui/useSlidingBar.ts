import { useEffect, useRef, useState } from 'react';

const MIN_MOVE = 6;

export const findScroller = (from: HTMLElement): HTMLElement | null => {
  for (let el = from.parentElement; el; el = el.parentElement) {
    if (el === document.body) return null;
    if (/auto|scroll/.test(getComputedStyle(el).overflowY)) return el;
  }
  return null;
};

type SlidingBarState = 'resting' | 'away' | 'shown' | 'leaving';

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

  const goToStart = () => {
    const start = startRef.current;
    const bar = barRef.current;
    if (!start || !bar || state === 'resting') return;

    // Not scrollIntoView: it also moves the window around the list, and the
    // bar goes under the header.
    const scroller = findScroller(start);
    const edge = scroller?.getBoundingClientRect().top ?? 0;
    const place = start.getBoundingClientRect().top - edge;
    const stickyTop = parseFloat(getComputedStyle(bar).top) || 0;
    // A pixel past the start: the bar keeps to the edge and does not jump.
    (scroller ?? window).scrollBy({ top: place - stickyTop + 1 });
  };

  /** What is left under the bar when it is at the edge. */
  const getRoom = () => {
    const start = startRef.current;
    const scroller = start && findScroller(start);
    return (
      (scroller?.clientHeight ?? window.innerHeight) -
      (barRef.current?.offsetHeight ?? 0)
    );
  };

  return { startRef, barRef, state, goToStart, getRoom };
}
