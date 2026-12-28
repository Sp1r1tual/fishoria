import { useEffect, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import type { IChatMessage } from '@/common/types';

import { WoodyButton } from '@/components/UI/buttons/WoodyButton/WoodyButton';
import { LineIcon } from '@/components/UI/icons/LineIcon';

import { useLingering } from '@/hooks/ui/useLingering';
import { useVisibleArea } from '@/hooks/ui/useVisibleArea';

import styles from './ChatDrawer.module.css';

/** How long the taps are caught after the chat has been closed. */
const SHIELD_MS = 500;

interface IChatDrawerProps {
  isOpen: boolean;
  unreadCount: number;
  newMessage?: IChatMessage;
  onOpen: () => void;
  onClose: () => void;
  children: ReactNode;
}

export function ChatDrawer({
  isOpen,
  unreadCount,
  newMessage,
  onOpen,
  onClose,
  children,
}: IChatDrawerProps) {
  const { t } = useTranslation();
  const panelRef = useRef<HTMLElement>(null);
  const isShielded = useLingering(isOpen, SHIELD_MS);
  useVisibleArea(panelRef);

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.querySelector('[aria-modal="true"]'))
        return;
      e.preventDefault();
      e.stopPropagation();
      onCloseRef.current();
    };
    // Capture phase, so the chat sees Escape before the lake does.
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen]);

  return (
    <>
      <div className={`${styles.button} ${isOpen ? styles.aside : ''}`}>
        <WoodyButton
          variant="glass"
          size="sm"
          isSquare
          onClick={onOpen}
          aria-expanded={isOpen}
          aria-label={t('hud.chat.title')}
          title={t('hud.chat.title')}
          icon={
            <LineIcon size={19} strokeWidth={2.4}>
              <path d="M21 12a8 8 0 0 1-8 8H4l2-3.2A8 8 0 1 1 21 12z" />
            </LineIcon>
          }
        />
        {unreadCount > 0 && (
          <span className={styles.count}>
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
        {!isOpen && newMessage && (
          <button
            key={newMessage.id}
            type="button"
            className={styles.preview}
            onClick={onOpen}
          >
            <b>{newMessage.user}</b> {newMessage.text}
          </button>
        )}
      </div>

      {/* The cross of the chat lies over the exit, so the second tap of a
          double one must land here, not on the exit or on the lake. */}
      {isShielded && (
        <div
          className={styles.shield}
          onClick={isOpen ? onClose : undefined}
          aria-hidden="true"
        />
      )}

      <section
        ref={panelRef}
        className={`${styles.panel} ${isOpen ? styles.open : ''}`}
        aria-label={t('hud.chat.title')}
      >
        {children}
      </section>
    </>
  );
}
