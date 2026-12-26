import { useEffect, useRef, useState } from 'react';

export function usePopover<T extends HTMLElement>(canOpen = true) {
  const ref = useRef<T>(null);
  const [isOpen, setIsOpen] = useState(false);

  if (isOpen && !canOpen) setIsOpen(false);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setIsOpen(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      setIsOpen(false);
      ref.current?.querySelector('button')?.focus();
    };

    // Capture phase, so the list sees the key before the game does.
    document.addEventListener('pointerdown', handlePointerDown, true);
    window.addEventListener('keydown', handleKeyDown, true);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [isOpen]);

  return { ref, isOpen, setIsOpen };
}
