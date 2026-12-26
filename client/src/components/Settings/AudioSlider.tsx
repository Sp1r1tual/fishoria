import type { CSSProperties } from 'react';

import styles from './Settings.module.css';

interface AudioSliderProps {
  id: string;
  label: string;
  value: number;
  isEnabled: boolean;
  onVolumeChange: (volume: number) => void;
  /** The player has let the slider go. */
  onRelease?: () => void;
}

export const AudioSlider = ({
  id,
  label,
  value,
  isEnabled,
  onVolumeChange,
  onRelease,
}: AudioSliderProps) => {
  return (
    <input
      id={id}
      name={id}
      type="range"
      min="0"
      max="100"
      value={value}
      disabled={!isEnabled}
      aria-label={label}
      aria-valuetext={`${value}%`}
      onChange={(e) => onVolumeChange(Number(e.target.value))}
      onPointerUp={onRelease}
      onKeyUp={(e) => {
        // Tab only brought the focus here.
        if (e.key !== 'Tab') onRelease?.();
      }}
      className={styles.slider}
      style={{ '--level': value / 100 } as CSSProperties}
    />
  );
};
