import { useEffect, type RefObject } from 'react';

/**
 * The part of the page that the on-screen keyboard leaves free, as
 * `--visible-top` and `--visible-height` on the element.
 */
export function useVisibleArea(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;

    const update = () => {
      const style = ref.current?.style;
      style?.setProperty('--visible-top', `${viewport.offsetTop}px`);
      style?.setProperty('--visible-height', `${viewport.height}px`);
    };
    update();

    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
    };
  }, [ref]);
}
