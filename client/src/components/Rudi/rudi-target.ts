import type { IBox } from './rudi-place';

const LOOK_EVERY_MS = 250;

/** Pages load, lists move under a finger: he keeps looking. */
export const watchPage = (look: () => void) => {
  const first = requestAnimationFrame(look);
  const timer = setInterval(look, LOOK_EVERY_MS);
  const options = { capture: true, passive: true };
  window.addEventListener('scroll', look, options);
  window.addEventListener('resize', look);
  return () => {
    cancelAnimationFrame(first);
    clearInterval(timer);
    window.removeEventListener('scroll', look, options);
    window.removeEventListener('resize', look);
  };
};

/** An open window covers the page: only what is in it can be shown then. */
const getWindows = () => [...document.querySelectorAll('[aria-modal="true"]')];

export const isPageCovered = () => getWindows().length > 0;

export const findTarget = (selector: string): HTMLElement | null => {
  const element = document.querySelector<HTMLElement>(selector);
  const isCovered = getWindows().some((window) => !window.contains(element));
  return element && !isCovered && element.getClientRects().length > 0
    ? element
    : null;
};

export const getBox = (element: Element): IBox => {
  const { left, top, right, bottom } = element.getBoundingClientRect();
  return { left, top, right, bottom };
};

export const isSameBox = (a: IBox | undefined, b: IBox | undefined) =>
  a === b ||
  (!!a &&
    !!b &&
    a.left === b.left &&
    a.top === b.top &&
    a.right === b.right &&
    a.bottom === b.bottom);
