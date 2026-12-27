import { useId, type ReactNode } from 'react';

import { useScrollReveal } from '@/hooks/ui/useScrollReveal';

import styles from './LandingSection.module.css';

interface LandingSectionProps {
  id: string;
  title: string;
  lead?: string;
  /** At least one screen high, for content that lies on a picture. */
  isScreen?: boolean;
  children: ReactNode;
}

export const LandingSection = ({
  id,
  title,
  lead,
  isScreen = false,
  children,
}: LandingSectionProps) => {
  const titleId = useId();
  const { elementRef, isVisible } = useScrollReveal({ threshold: 0.03 });

  return (
    <section
      ref={elementRef}
      id={id}
      className={`${styles.section} ${isScreen ? styles.screen : ''} ${
        isVisible ? styles.visible : ''
      }`}
      aria-labelledby={titleId}
      data-over-water={isScreen || undefined}
    >
      <div className={styles.head}>
        <h2 id={titleId} className={styles.title}>
          {title}
        </h2>
        {lead && <p className={styles.lead}>{lead}</p>}
      </div>
      {children}
    </section>
  );
};
