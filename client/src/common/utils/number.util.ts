import i18next from 'i18next';

const formats = new Map<string, Intl.NumberFormat>();

/** `digits` after the point, or up to three when they are not given. */
export function formatDecimal(
  value: number,
  digits?: number,
  language = i18next.language || 'en',
): string {
  const key = `${language} ${digits}`;
  let format = formats.get(key);
  if (!format) {
    format = new Intl.NumberFormat(language, {
      minimumFractionDigits: digits ?? 0,
      maximumFractionDigits: digits ?? 3,
    });
    formats.set(key, format);
  }
  return format.format(value);
}

export const formatRange = (from: number, to: number, language?: string) =>
  `${formatDecimal(from, undefined, language)}–${formatDecimal(to, undefined, language)}`;
