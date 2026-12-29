import type { MouseEvent } from 'react';

import { useClickSound } from './useSoundEffect';

/** What every button of the game does on a click. */
export function useClickWithSound(
  onClick?: (e: MouseEvent<HTMLButtonElement>) => void,
  isLoud = true,
) {
  const playClick = useClickSound();
  return (e: MouseEvent<HTMLButtonElement>) => {
    if (isLoud) playClick();
    onClick?.(e);
  };
}
