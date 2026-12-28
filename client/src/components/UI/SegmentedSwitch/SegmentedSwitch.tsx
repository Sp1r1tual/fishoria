import type { Key } from 'react';

import styles from './SegmentedSwitch.module.css';

interface ISegment<T> {
  value: T;
  label: string;
  /** The full name, when the label is an abbreviation. */
  title?: string;
  lang?: string;
}

interface ISegmentedSwitchProps<T> {
  segments: readonly ISegment<T>[];
  value: T | undefined;
  onChange: (value: T) => void;
  ariaLabel: string;
  size?: 'sm' | 'md';
  className?: string;
}

/** One of a few short values, all in sight. */
export const SegmentedSwitch = <T extends Key>({
  segments,
  value,
  onChange,
  ariaLabel,
  size = 'md',
  className = '',
}: ISegmentedSwitchProps<T>) => (
  <div
    className={`${styles.switch} ${styles[size]} ${className}`}
    role="group"
    aria-label={ariaLabel}
  >
    {segments.map(({ value: own, label, title, lang }) => (
      <button
        key={own}
        type="button"
        lang={lang}
        aria-pressed={value === own}
        aria-label={title}
        title={title}
        onClick={() => onChange(own)}
      >
        {label}
      </button>
    ))}
  </div>
);
