import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { SupportedLanguageType } from '@/i18n';

import { Clip } from './Clip';
import { Lightbox } from './Lightbox';
import { FEATURES, getFiles, PICTURE_SIZE } from './Features.config';

import styles from './Features.module.css';

/** Every feature is shown by a real moment of the game. */
export const Features = () => {
  const { t, i18n } = useTranslation();
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const features = FEATURES.map((feature) => ({
    id: feature.id,
    isWide: 'isWide' in feature,
    ...getFiles(feature, i18n.language as SupportedLanguageType),
    title: t(`landing.features.${feature.id}.title`),
    text: t(`landing.features.${feature.id}.text`),
    alt: t(`landing.features.${feature.id}.alt`),
  }));

  return (
    <>
      <ul className={styles.features}>
        {features.map(({ id, isWide, picture, clip, title, text, alt }, i) => (
          <li key={id} className={isWide ? styles.wide : undefined}>
            <button
              type="button"
              className={styles.picture}
              onClick={() => setOpenIndex(i)}
              aria-label={t('landing.gallery.open', { caption: title })}
            >
              <img
                src={picture}
                alt={alt}
                loading="lazy"
                fetchPriority="low"
                decoding="async"
              />
              {clip && <Clip {...clip} />}
            </button>
            <h3>{title}</h3>
            <p>{text}</p>
          </li>
        ))}
      </ul>

      {openIndex !== null && (
        <Lightbox
          pictures={features.map(({ full, title, alt }) => ({
            src: full,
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
