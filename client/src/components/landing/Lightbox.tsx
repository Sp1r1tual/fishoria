import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

import { useDialog } from '@/hooks/ui/useDialog';

import styles from './Lightbox.module.css';

interface IPicture {
  src: string;
  width: number;
  height: number;
  alt: string;
  caption: string;
}

interface LightboxProps {
  pictures: IPicture[];
  index: number;
  onChange: (index: number) => void;
  onClose: () => void;
}

/** How far a finger moves, in pixels, to turn the page. */
const SWIPE = 48;

/** One picture over the whole screen, with a way to the others. */
export const Lightbox = ({
  pictures,
  index,
  onChange,
  onClose,
}: LightboxProps) => {
  const { t } = useTranslation();
  const dialogRef = useDialog<HTMLDivElement>(true, onClose);
  const swipeStartRef = useRef<number | null>(null);

  const { src, width, height, alt, caption } = pictures[index];

  const turn = (step: 1 | -1) =>
    onChange((index + step + pictures.length) % pictures.length);

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft') turn(-1);
    if (e.key === 'ArrowRight') turn(1);
  };

  const handlePointerUp = (e: PointerEvent) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (start === null) return;
    const distance = e.clientX - start;
    if (Math.abs(distance) >= SWIPE) turn(distance > 0 ? -1 : 1);
  };

  return createPortal(
    <div
      ref={dialogRef}
      className={styles.lightbox}
      role="dialog"
      aria-modal="true"
      aria-label={t('landing.gallery.ariaLabel')}
      tabIndex={-1}
      onKeyDown={handleKeyDown}
    >
      <div
        className={styles.stage}
        // Only the dark around the picture.
        onClick={(e) => e.target === e.currentTarget && onClose()}
        onPointerDown={(e) => {
          swipeStartRef.current = e.pointerType === 'mouse' ? null : e.clientX;
        }}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          swipeStartRef.current = null;
        }}
      >
        <img
          key={src}
          src={src}
          alt={alt}
          width={width}
          height={height}
          draggable={false}
          className={`${styles.picture} dialog-in`}
        />
      </div>

      <button
        type="button"
        className={`${styles.button} ${styles.previous}`}
        onClick={() => turn(-1)}
        aria-label={t('landing.gallery.previous')}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="m15 5-7 7 7 7" />
        </svg>
      </button>

      <p className={styles.caption} aria-live="polite">
        <span>{caption}</span>
        <span className={styles.counter}>
          {index + 1} / {pictures.length}
        </span>
      </p>

      <button
        type="button"
        className={`${styles.button} ${styles.next}`}
        onClick={() => turn(1)}
        aria-label={t('landing.gallery.next')}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="m9 5 7 7-7 7" />
        </svg>
      </button>

      <button
        type="button"
        className={`${styles.button} ${styles.close}`}
        onClick={onClose}
        aria-label={t('common.close')}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      </button>
    </div>,
    document.getElementById('portal-root') ?? document.body,
  );
};
