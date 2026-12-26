import { useState } from 'react';

import styles from './Crossfade.module.css';

interface CrossfadeProps {
  src: string;
  alt: string;
}

/** The next picture comes up over the last one, and only when it is loaded. */
export const Crossfade = ({ src, alt }: CrossfadeProps) => {
  const [shown, setShown] = useState(src);
  const [loaded, setLoaded] = useState<string | null>(null);

  const pictures = shown === src ? [src] : [shown, src];

  return pictures.map((url) => (
    <img
      key={url}
      src={url}
      alt={url === src ? alt : ''}
      loading="lazy"
      className={`${styles.picture} ${
        url === shown ? '' : loaded === url ? styles.arriving : styles.waiting
      }`}
      onLoad={() => setLoaded(url)}
      onAnimationEnd={() => setShown(url)}
    />
  ));
};
