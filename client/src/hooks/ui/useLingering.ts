import { useEffect, useState } from 'react';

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
