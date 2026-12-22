import { useEffect, useRef } from 'react';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Open dialogs, newest last. Only the top one reacts to keys. */
const openDialogs: symbol[] = [];

/**
 * Keyboard behaviour for a modal dialog:
 * - moves focus into the dialog when it opens and back when it closes;
 * - keeps Tab inside the dialog;
 * - closes it on Escape. A dialog without `onClose` stays open: it needs an
 *   answer. Either way the game does not see that Escape.
 *
 * Put the returned ref on the dialog element and give it `tabIndex={-1}`.
 */
export function useDialog<T extends HTMLElement>(
  isOpen: boolean,
  onClose?: () => void,
) {
  const ref = useRef<T>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!isOpen) return;

    const id = Symbol('dialog');
    openDialogs.push(id);
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.focus({ preventScroll: true });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (openDialogs[openDialogs.length - 1] !== id) return;
      const node = ref.current;

      if (e.key === 'Escape') {
        // Also without `onClose`: Escape leaves the lake, and the fish in the
        // catch dialog would be lost.
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current?.();
        return;
      }

      if (e.key !== 'Tab' || !node) return;

      const items = [...node.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
        (el) => el.offsetParent !== null || el === document.activeElement,
      );
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;

      if (e.shiftKey && (active === first || active === node)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !node.contains(active))) {
        e.preventDefault();
        first.focus();
      }
    };

    // Capture phase, so the dialog sees Escape before the game does.
    window.addEventListener('keydown', handleKeyDown, true);

    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      openDialogs.splice(openDialogs.indexOf(id), 1);
      if (previous?.isConnected) previous.focus({ preventScroll: true });
    };
  }, [isOpen]);

  return ref;
}
