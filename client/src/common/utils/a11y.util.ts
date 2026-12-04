import type { KeyboardEvent } from 'react';

/**
 * onKeyDown for an element with role="button" that is not a <button>:
 * Enter and Space click it, as they would a real button.
 */
export function activateOnKey(e: KeyboardEvent<HTMLElement>) {
  if (e.target !== e.currentTarget) return;
  if (e.key !== 'Enter' && e.key !== ' ') return;
  e.preventDefault();
  e.currentTarget.click();
}
