import { useState } from 'react';

import styles from './Crossfade.module.css';

interface CrossfadeProps {
  src: string;
  /** A small picture of the same place: it stands in while `src` loads. */
  preview: string;
  alt: string;
}

/** The next picture comes up over the last one, and only when it is loaded. */
export const Crossfade = ({ src, preview, alt }: CrossfadeProps) => {
  const [shown, setShown] = useState(src);
  const [loaded, setLoaded] = useState<string | null>(null);

  const picture = (url: string, state = '') => (
    <img
      key={url}
      src={url}
      alt={url === src ? alt : ''}
      loading="lazy"
      className={`${styles.picture} ${state}`}
      onLoad={() => setLoaded(url)}
      onAnimationEnd={() => setShown(url)}
    />
  );

  if (shown === src) return [picture(src)];

  return [
    picture(shown),
    <img
      key={`preview-${src}`}
      src={preview}
      alt=""
      className={`${styles.picture} ${styles.preview}`}
    />,
    picture(src, loaded === src ? styles.arriving : styles.waiting),
  ];
};
