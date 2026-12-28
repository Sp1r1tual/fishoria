import { useSyncExternalStore } from 'react';

const subscribe = (onChange: () => void) => {
  window.addEventListener('scroll', onChange, { passive: true });
  return () => window.removeEventListener('scroll', onChange);
};

/** Whether the page is scrolled further than so many px. */
export const useScrolled = (distance: number): boolean =>
  useSyncExternalStore(subscribe, () => window.scrollY > distance);
