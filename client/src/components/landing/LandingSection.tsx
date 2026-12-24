import { useId, type ReactNode } from 'react';

import { useScrollReveal } from '@/hooks/ui/useScrollReveal';

import styles from './LandingSection.module.css';

interface LandingSectionProps {
  title: string;
  children: ReactNode;
}

/** A part below the first screen: comes up when the page gets to it. */
export const LandingSection = ({ title, children }: LandingSectionProps) => {
  const titleId = useId();
  const { elementRef, isVisible } = useScrollReveal({ threshold: 0.1 });

  return (
    <section
      ref={elementRef}
      className={`${styles.section} ${isVisible ? styles.visible : ''}`}
      aria-labelledby={titleId}
    >
      <h2 id={titleId} className={styles.title}>
        {title}
      </h2>
      {children}
    </section>
  );
};
