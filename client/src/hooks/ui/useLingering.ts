import { useEffect, useState } from 'react';

/**
 * True while the thing is visible and for `ms` after that: time enough for
 * it to fade out before it leaves the page.
 */
export function useLingering(isVisible: boolean, ms: number): boolean {
  const [isLingering, setIsLingering] = useState(isVisible);

  useEffect(() => {
    const timer = setTimeout(
      () => setIsLingering(isVisible),
      isVisible ? 0 : ms,
    );
    return () => clearTimeout(timer);
  }, [isVisible, ms]);

  return isVisible || isLingering;
}
