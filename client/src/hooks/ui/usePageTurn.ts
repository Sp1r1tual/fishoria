import { useLayoutEffect, useRef } from 'react';

import { findScroller } from './useSlidingBar';

import { isMotionReduced } from '@/common/utils/a11y.util';

const SHIFT_PX = 44;
const OUT_MS = 150;
const IN_MS = 240;
const SHRINK_MS = 520;
const SHRINK_EASING = 'cubic-bezier(0.45, 0, 0.15, 1)';

interface ILeavingPage {
  copy: HTMLElement;
  top: number;
  height: number;
  /** 1: the next page, -1: the one before. */
  step: 1 | -1;
  heldHeight: number;
}

const getPage = (zone: HTMLElement | null) =>
  zone?.querySelector<HTMLElement>(':scope > [data-page]') ?? null;

const canAnimate = (element: HTMLElement): boolean =>
  !!element.animate && !isMotionReduced();

/**
 * The zone gets its own height back, and what is under it (the footer) comes
 * up slowly. The way begins at the edge of the screen: most of a long page is
 * out of sight, and the visible part of the way would take no time.
 */
const shrink = (zone: HTMLElement, from: number) => {
  const scroller = findScroller(zone) ?? document.documentElement;
  const { scrollTop } = scroller;

  zone.style.minHeight = '';
  const end = zone.offsetHeight;
  const room = window.innerHeight - zone.getBoundingClientRect().top;
  const start = Math.min(from, room);
  if (start - end < 2 || !canAnimate(zone)) return;

  zone.animate(
    { minHeight: [`${start}px`, `${end}px`] },
    { duration: SHRINK_MS, easing: SHRINK_EASING },
  );
  // The browser has moved it while the page was measured.
  scroller.scrollTop = scrollTop;
};

/**
 * One page moves away while the next one shows up. `zoneRef` goes on an element
 * whose only child has `data-page` and `key={pageId}`; `leave` is called right
 * before the page is changed, while the old one is still there.
 */
export function usePageTurn(pageId: string | number, axis: 'X' | 'Y' = 'X') {
  const zoneRef = useRef<HTMLDivElement>(null);
  const leavingRef = useRef<ILeavingPage | null>(null);

  /** `heldHeight`: the zone stays at least so high until `release`. */
  const leave = (step: 1 | -1, heldHeight = 0) => {
    const zone = zoneRef.current;
    const page = getPage(zone);
    if (!zone || !page) return;
    leavingRef.current = {
      copy: page.cloneNode(true) as HTMLElement,
      top: page.getBoundingClientRect().top,
      height: zone.offsetHeight,
      step,
      heldHeight,
    };
  };

  const release = () => {
    const zone = zoneRef.current;
    if (zone?.style.minHeight) shrink(zone, zone.offsetHeight);
  };

  useLayoutEffect(() => {
    const old = leavingRef.current;
    leavingRef.current = null;
    const zone = zoneRef.current;
    const page = getPage(zone);
    if (!old || !zone || !page) return;

    // First of all: a shorter page would let the browser move the scroll.
    zone.style.minHeight = `${old.heldHeight || old.height}px`;

    let stage: HTMLElement | null = null;

    if (canAnimate(page)) {
      stage = document.createElement('div');
      stage.inert = true;
      Object.assign(stage.style, {
        position: 'absolute',
        left: '0',
        right: '0',
        top: `${old.top - zone.getBoundingClientRect().top}px`,
        height: `${Math.max(0, window.innerHeight - old.top)}px`,
        overflow: 'clip',
        overflowClipMargin: '40px',
        pointerEvents: 'none',
      });
      old.copy.removeAttribute('data-page');
      stage.append(old.copy);
      zone.append(stage);

      const { finished } = old.copy.animate(
        {
          opacity: [1, 0],
          transform: ['none', `translate${axis}(${-SHIFT_PX * old.step}px)`],
        },
        { duration: OUT_MS, easing: 'ease-in', fill: 'forwards' },
      );
      const gone = stage;
      finished.then(
        () => gone.remove(),
        () => {},
      );
      // Only the old page moves: a moving text is blurred on some screens, and
      // on the new one it would be seen, see `fade-in` in index.css.
      page.animate(
        { opacity: [0, 1] },
        { duration: IN_MS, delay: 70, easing: 'ease-out', fill: 'backwards' },
      );
    }

    if (!old.heldHeight) shrink(zone, old.height);
    return () => stage?.remove();
  }, [pageId, axis]);

  return { zoneRef, leave, release };
}
