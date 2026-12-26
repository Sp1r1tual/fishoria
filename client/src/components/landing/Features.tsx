import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { SupportedLanguageType } from '@/i18n';

import { Lightbox } from './Lightbox';
import { FEATURES, getPicture, PICTURE_SIZE } from './Features.config';

import styles from './Features.module.css';

/** Every feature is shown by a real moment of the game, in the same language. */
export const Features = () => {
  const { t, i18n } = useTranslation();
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const features = FEATURES.map((id) => ({
    id,
    ...getPicture(id, i18n.language as SupportedLanguageType),
    title: t(`landing.features.${id}.title`),
    text: t(`landing.features.${id}.text`),
    alt: t(`landing.features.${id}.alt`),
  }));

  return (
    <>
      <ul className={styles.features}>
        {features.map(({ id, small, large, title, text, alt }, i) => (
          <li key={id}>
            <button
              type="button"
              className={styles.picture}
              onClick={() => setOpenIndex(i)}
              aria-label={t('landing.gallery.open', { caption: title })}
            >
              <img
                src={small}
                srcSet={`${small} 1280w, ${large} 2560w`}
                sizes="(max-width: 700px) 100vw, min(48vw, 840px)"
                {...PICTURE_SIZE}
                alt={alt}
                loading="lazy"
                decoding="async"
              />
            </button>
            <h3>{title}</h3>
            <p>{text}</p>
          </li>
        ))}
      </ul>

      {openIndex !== null && (
        <Lightbox
          pictures={features.map(({ large, title, alt }) => ({
            src: large,
            caption: title,
            alt,
            ...PICTURE_SIZE,
          }))}
          index={openIndex}
          onChange={setOpenIndex}
          onClose={() => setOpenIndex(null)}
        />
      )}
    </>
  );
};
