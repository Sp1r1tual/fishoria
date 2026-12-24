export const SUPPORTED_LANGUAGES = ['en', 'uk'] as const;

export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export const DEFAULT_LANGUAGE: SupportedLanguage = 'en';

export const isSupportedLanguage = (
  value: unknown,
): value is SupportedLanguage =>
  typeof value === 'string' &&
  (SUPPORTED_LANGUAGES as readonly string[]).includes(value);

/**
 * Maps any incoming language value (query string, token, DB) to a supported
 * one. Keeps cache keys bounded: `?lang=<anything>` must not create new keys.
 */
export const normalizeLanguage = (
  ...candidates: unknown[]
): SupportedLanguage => {
  for (const candidate of candidates) {
    if (isSupportedLanguage(candidate)) return candidate;
  }
  return DEFAULT_LANGUAGE;
};

/** `ua` is what older versions of the client called Ukrainian. */
export const isUkrainian = (language?: string): boolean =>
  language === 'uk' || language === 'ua';
