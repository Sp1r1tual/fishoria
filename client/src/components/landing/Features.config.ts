import type { SupportedLanguageType } from '@/i18n';

/** `bite_uk.webp` and `bite_uk_small.webp`: 2560 and 1280 px wide. */
const FILES = import.meta.glob<string>('@/assets/landing/game/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});

/** The texts are in `landing.features`. */
export const FEATURES = [
  'bite',
  'fight',
  'depth',
  'weather',
  'progress',
  'trophy',
] as const;

type FeatureType = (typeof FEATURES)[number];

export const PICTURE_SIZE = { width: 2560, height: 1440 };

export const getPicture = (id: FeatureType, lang: SupportedLanguageType) => {
  const path = `/src/assets/landing/game/${id}_${lang}`;
  return { small: FILES[`${path}_small.webp`], large: FILES[`${path}.webp`] };
};
