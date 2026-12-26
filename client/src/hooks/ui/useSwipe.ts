import { useRef, type TouchEvent } from 'react';

/** Shorter than this it is a tap, px. */
const MIN_DISTANCE = 45;
/** A swipe goes to the side: this many times more than up or down. */
const MIN_SLOPE = 1.4;

/**
 * Handlers for swipes to the left and right. What is inside an element with
 * `data-no-swipe` has its own scrolling and is left alone.
 */
export function useSwipe(onSwipe: (direction: 'left' | 'right') => void) {
  const startRef = useRef<{ x: number; y: number } | null>(null);

  return {
    onTouchStart: (e: TouchEvent) => {
      const isOwnScroll =
        e.target instanceof Element && e.target.closest('[data-no-swipe]');
      const touch = e.touches[0];
      // Two fingers zoom the page.
      startRef.current =
        isOwnScroll || e.touches.length > 1
          ? null
          : { x: touch.clientX, y: touch.clientY };
    },
    onTouchEnd: (e: TouchEvent) => {
      const start = startRef.current;
      startRef.current = null;
      if (!start) return;
      const touch = e.changedTouches[0];
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      if (Math.abs(dx) < MIN_DISTANCE) return;
      if (Math.abs(dx) < Math.abs(dy) * MIN_SLOPE) return;
      onSwipe(dx < 0 ? 'left' : 'right');
    },
  };
}
