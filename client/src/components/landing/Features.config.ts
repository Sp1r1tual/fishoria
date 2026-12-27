import type { SupportedLanguageType } from '@/i18n';

/**
 * `bite_uk.webp` is the whole screen of the game, for the big view. A feature
 * with a clip shows the moment itself: `bite.webm`, `bite.mp4` for browsers
 * without AV1, and `bite.webp`, its first frame. The others have
 * `progress_uk_small.webp` instead.
 */
const FILES = import.meta.glob<string>(
  '@/assets/landing/game/*.{webp,webm,mp4}',
  { eager: true, query: '?url', import: 'default' },
);

/** The texts are in `landing.features`. */
export const FEATURES = [
  { id: 'bite', hasClip: true },
  { id: 'fight', hasClip: true },
  { id: 'weather', hasClip: true, isWide: true },
  { id: 'depth', hasClip: true },
  { id: 'progress' },
  { id: 'trophy', isWide: true },
] as const satisfies readonly {
  id: string;
  hasClip?: boolean;
  isWide?: boolean;
}[];

type FeatureType = (typeof FEATURES)[number];

export const PICTURE_SIZE = { width: 2560, height: 1440 };

const getFile = (name: string) => FILES[`/src/assets/landing/game/${name}`];

export const getFiles = (feature: FeatureType, lang: SupportedLanguageType) => {
  const { id } = feature;
  const hasClip = 'hasClip' in feature;
  return {
    full: getFile(`${id}_${lang}.webp`),
    picture: getFile(hasClip ? `${id}.webp` : `${id}_${lang}_small.webp`),
    clip: hasClip
      ? { webm: getFile(`${id}.webm`), mp4: getFile(`${id}.mp4`) }
      : null,
  };
};
