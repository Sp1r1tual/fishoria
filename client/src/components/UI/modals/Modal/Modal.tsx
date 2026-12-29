import { useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { useDialog } from '@/hooks/ui/useDialog';
import { useVisibleArea } from '@/hooks/ui/useVisibleArea';

import { CircleButton } from '../../buttons/CircleButton/CircleButton';

import styles from './Modal.module.css';

interface IModalProps {
  isOpen: boolean;
  onClose?: () => void;
  title?: string;
  children: ReactNode;
  width?: string;
  maxWidth?: string;
  showCloseButton?: boolean;
  /** A round button across from the closing one. */
  headerButton?: ReactNode;
  isOnTop?: boolean;
  disableScroll?: boolean;
  /** For a field at the bottom: an on-screen keyboard must not cover it. */
  isAboveKeyboard?: boolean;
}

export function Modal({
  isOpen,
  onClose,
  title,
  children,
  width,
  maxWidth,
  showCloseButton = false,
  headerButton,
  isOnTop = false,
  disableScroll = false,
  isAboveKeyboard = false,
}: IModalProps) {
  const dialogRef = useDialog<HTMLDivElement>(isOpen, onClose);
  const titleId = useId();
  const overlayRef = useRef<HTMLDivElement>(null);
  useVisibleArea(overlayRef);

  if (!isOpen) return null;

  return createPortal(
    <div
      ref={overlayRef}
      className={`${styles.overlay} ${isOnTop ? styles.onTop : ''} ${
        isAboveKeyboard ? styles.aboveKeyboard : ''
      }`}
      onClick={(e) => e.target === e.currentTarget && onClose?.()}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        tabIndex={-1}
        className={`${styles.modal} dialog-in`}
        style={
          {
            width: width || '100%',
            '--modal-max-width': maxWidth || '500px',
          } as React.CSSProperties
        }
      >
        {(title || showCloseButton) && (
          <div className={styles.header}>
            {headerButton && (
              <div className={styles.headerButton}>{headerButton}</div>
            )}
            {title && (
              <h2 id={titleId} className={styles.title}>
                {title}
              </h2>
            )}
            {showCloseButton && (
              <CircleButton
                variant="brown"
                size="md"
                onClick={() => onClose?.()}
                disabled={!onClose}
                className={styles.closeBtn}
              />
            )}
          </div>
        )}
        <div
          className={`${styles.content} ${disableScroll ? styles.noScroll : ''}`}
        >
          {children}
        </div>
      </div>
    </div>,
    document.getElementById('portal-root') || document.body,
  );
}
