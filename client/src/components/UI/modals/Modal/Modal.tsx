import { useId, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { useDialog } from '@/hooks/ui/useDialog';

import { CircleButton } from '../../buttons/CircleButton/CircleButton';

import styles from './Modal.module.css';

interface IModalProps {
  isOpen: boolean;
  /** Without it the window stays until the answer. */
  onClose?: () => void;
  title?: string;
  children: ReactNode;
  width?: string;
  maxWidth?: string;
  showCloseButton?: boolean;
  /** Above everything else, other windows included. */
  isOnTop?: boolean;
  disableScroll?: boolean;
}

export function Modal({
  isOpen,
  onClose,
  title,
  children,
  width,
  maxWidth,
  showCloseButton = false,
  isOnTop = false,
  disableScroll = false,
}: IModalProps) {
  const dialogRef = useDialog<HTMLDivElement>(isOpen, onClose);
  const titleId = useId();

  if (!isOpen) return null;

  return createPortal(
    <div
      className={`${styles.overlay} ${isOnTop ? styles.onTop : ''}`}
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
