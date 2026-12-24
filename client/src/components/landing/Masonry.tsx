import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useScrollReveal } from '@/hooks/ui/useScrollReveal';

import { SkeletonImage } from '../UI/skeletons/SkeletonImage/SkeletonImage';

import { Lightbox } from './Lightbox';

import styles from './Masonry.module.css';

/** The texts are in `landing.gallery.pictures`, in the same order. */
const PICTURES = [
  {
    src: 'https://ysmdydtvfgtffymgillf.supabase.co/storage/v1/object/sign/Game/landing/grid_image_1.webp?token=eyJraWQiOiJzdG9yYWdlLXVybC1zaWduaW5nLWtleV8zYWEzNmIwMC1mZDM5LTRjNzYtOGY4NC1jOTk0NWE1OGJjYjYiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJHYW1lL2xhbmRpbmcvZ3JpZF9pbWFnZV8xLndlYnAiLCJpYXQiOjE3Nzc0NTA5NDUsImV4cCI6NDg5OTUxNDk0NX0.M-3dvmkzWcUDSBIjz2TdR99NVxD6ABeYDQ9uGVx20Nk',
    width: 1919,
    height: 869,
  },
  {
    src: 'https://ysmdydtvfgtffymgillf.supabase.co/storage/v1/object/sign/Game/landing/grid_image_2.webp?token=eyJraWQiOiJzdG9yYWdlLXVybC1zaWduaW5nLWtleV8zYWEzNmIwMC1mZDM5LTRjNzYtOGY4NC1jOTk0NWE1OGJjYjYiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJHYW1lL2xhbmRpbmcvZ3JpZF9pbWFnZV8yLndlYnAiLCJpYXQiOjE3Nzc0NTI2OTUsImV4cCI6NDg5OTUxNjY5NX0.trD2XRCk-S8l94F4u8EdwyQzpQoFy-19gDzxqwpOQho',
    width: 351,
    height: 757,
  },
  {
    src: 'https://ysmdydtvfgtffymgillf.supabase.co/storage/v1/object/sign/Game/landing/grid_image_3.webp?token=eyJraWQiOiJzdG9yYWdlLXVybC1zaWduaW5nLWtleV8zYWEzNmIwMC1mZDM5LTRjNzYtOGY4NC1jOTk0NWE1OGJjYjYiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJHYW1lL2xhbmRpbmcvZ3JpZF9pbWFnZV8zLndlYnAiLCJpYXQiOjE3Nzc0NTEwMDgsImV4cCI6NDg5OTUxNTAwOH0.ZauiZNip4SqeR1SF4jBiUFtU2Np3DKnSvT_W_NQEiX0',
    width: 1919,
    height: 866,
  },
  {
    src: 'https://ysmdydtvfgtffymgillf.supabase.co/storage/v1/object/sign/Game/landing/grid_image_4.webp?token=eyJraWQiOiJzdG9yYWdlLXVybC1zaWduaW5nLWtleV8zYWEzNmIwMC1mZDM5LTRjNzYtOGY4NC1jOTk0NWE1OGJjYjYiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJHYW1lL2xhbmRpbmcvZ3JpZF9pbWFnZV80LndlYnAiLCJpYXQiOjE3Nzc0NTEwMzMsImV4cCI6NDg5OTUxNTAzM30.Zcs6LZAZhYmb3mOmFpTd_juOVcQhlIPAXRB9reXBVzg',
    width: 905,
    height: 605,
  },
  {
    src: 'https://ysmdydtvfgtffymgillf.supabase.co/storage/v1/object/sign/Game/landing/grid_image_5.webp?token=eyJraWQiOiJzdG9yYWdlLXVybC1zaWduaW5nLWtleV8zYWEzNmIwMC1mZDM5LTRjNzYtOGY4NC1jOTk0NWE1OGJjYjYiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJHYW1lL2xhbmRpbmcvZ3JpZF9pbWFnZV81LndlYnAiLCJpYXQiOjE3Nzc0NTEwNjIsImV4cCI6NDg5OTUxNTA2Mn0.Ot6wolTj5TRhi4x1HeWrcXLARynjPDKdEHMKl-HN-8k',
    width: 1919,
    height: 623,
  },
];

export const Masonry = () => {
  const { t } = useTranslation();
  const { elementRef, isVisible } = useScrollReveal<HTMLUListElement>({
    threshold: 0.1,
  });
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const texts = t('landing.gallery.pictures', { returnObjects: true }) as {
    caption: string;
    alt: string;
  }[];
  const pictures = PICTURES.map((picture, i) => ({ ...picture, ...texts[i] }));

  return (
    <>
      <ul
        ref={elementRef}
        className={`${styles.masonry} ${isVisible ? styles.visible : ''}`}
        aria-label={t('landing.gallery.ariaLabel')}
      >
        {pictures.map(({ src, alt, caption }, i) => (
          <li key={src} className={styles.item}>
            <button
              type="button"
              className={styles.button}
              onClick={() => setOpenIndex(i)}
              aria-label={t('landing.gallery.open', { caption })}
            >
              <SkeletonImage
                src={src}
                alt={alt}
                className={styles.image}
                wrapperClassName={styles.imageWrapper}
                imgProps={{
                  fetchPriority: i === 0 ? 'high' : 'auto',
                  loading: i === 0 ? 'eager' : 'lazy',
                }}
              />
              <span className={styles.caption}>{caption}</span>
            </button>
          </li>
        ))}
      </ul>

      {openIndex !== null && (
        <Lightbox
          pictures={pictures}
          index={openIndex}
          onChange={setOpenIndex}
          onClose={() => setOpenIndex(null)}
        />
      )}
    </>
  );
};
