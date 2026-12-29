import { useEffect, useRef } from 'react';

/** For what is not a dialog: an open dialog takes the key first. */
export function useEscape(onEscape: () => void, isActive = true) {
  const onEscapeRef = useRef(onEscape);
  useEffect(() => {
    onEscapeRef.current = onEscape;
  });

  useEffect(() => {
    if (!isActive) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.querySelector('[aria-modal="true"]'))
        return;
      e.preventDefault();
      e.stopPropagation();
      onEscapeRef.current();
    };
    // Capture phase, so this one sees Escape before what is under it does.
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isActive]);
}
