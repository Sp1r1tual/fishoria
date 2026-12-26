import { useEffect, type RefObject } from 'react';

/**
 * Scrolls the row so that its pressed button is in the middle and the
 * neighbours are seen too: also when the row gets its size later or the phone
 * is turned. Not `scrollIntoView`: that moves the page as well.
 */
export function useCenteredItem(
  rowRef: RefObject<HTMLElement | null>,
  chosen: string,
) {
  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const center = (behavior: ScrollBehavior) => {
      const item = row.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (!item) return;
      const middle = item.offsetLeft - (row.clientWidth - item.offsetWidth) / 2;
      row.scrollTo?.({ left: middle, behavior });
    };

    center('smooth');
    let width = row.clientWidth;
    const observer = new ResizeObserver(() => {
      if (row.clientWidth === width) return;
      width = row.clientWidth;
      center('instant');
    });
    observer.observe(row);
    return () => observer.disconnect();
  }, [rowRef, chosen]);
}
