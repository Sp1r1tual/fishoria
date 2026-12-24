import styles from './BluredOverlay.module.css';

interface BluredOverlayProps {
  opacity?: number;
  blurSize?: string;
}

export function BluredOverlay({
  opacity = 0.5,
  blurSize = '8px',
}: BluredOverlayProps) {
  return (
    <div
      className={styles.overlay}
      style={{
        backgroundColor: `rgba(2, 6, 23, ${opacity})`,
        backdropFilter: `blur(${blurSize})`,
        WebkitBackdropFilter: `blur(${blurSize})`,
      }}
    />
  );
}
