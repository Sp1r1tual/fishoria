import { useLayoutEffect, useRef } from 'react';

import { isMotionReduced } from '@/common/utils/a11y.util';

const SLIDE_MS = 260;
const SLIDE_EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';

/**
 * When one item of a list opens, those under it slide to their new places. The
 * page is laid out only once and the rest is done by the video card: growing
 * the item step by step would repaint everything behind it on every frame.
 *
 * `ref` and `onClickCapture` go on the element around the items.
 */
export function useSlidingItems(selector: string) {
  const ref = useRef<HTMLDivElement>(null);
  const topsRef = useRef<Map<HTMLElement, number> | null>(null);

  const getItems = () => [
    ...(ref.current?.querySelectorAll<HTMLElement>(selector) ?? []),
  ];

  // Before the click has done anything.
  const onClickCapture = () => {
    topsRef.current = new Map(
      getItems().map((item) => [item, item.offsetTop] as const),
    );
  };

  useLayoutEffect(() => {
    const tops = topsRef.current;
    topsRef.current = null;
    if (!tops || isMotionReduced()) return;

    for (const item of getItems()) {
      const shift = (tops.get(item) ?? item.offsetTop) - item.offsetTop;
      if (shift === 0) continue;
      item.animate?.(
        { transform: [`translateY(${shift}px)`, 'none'] },
        { duration: SLIDE_MS, easing: SLIDE_EASING },
      );
    }
  });

  return { ref, onClickCapture };
}
