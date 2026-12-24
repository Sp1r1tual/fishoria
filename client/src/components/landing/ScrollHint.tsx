import { useEffect, useState } from 'react';

import styles from './ScrollHint.module.css';

/** An arrow at the edge of the first screen until the page is scrolled. */
export const ScrollHint = () => {
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    if (!isVisible) return;

    const handleScroll = () => {
      if (window.scrollY > 75) setIsVisible(false);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [isVisible]);

  return (
    <svg
      className={`${styles.scrollHint} ${isVisible ? '' : styles.hidden}`}
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d="m5 9 7 7 7-7" />
    </svg>
  );
};
