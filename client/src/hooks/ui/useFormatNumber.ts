import { useTranslation } from 'react-i18next';

const SHORT_FROM = 1_000_000;

export function useFormatNumber() {
  const { language } = useTranslation().i18n;

  /** For tight places millions come as "1.25M": cut, never rounded up. */
  return (value: number, isShort = false) =>
    new Intl.NumberFormat(
      language,
      isShort && value >= SHORT_FROM
        ? {
            notation: 'compact',
            maximumFractionDigits: 2,
            roundingMode: 'trunc',
          }
        : undefined,
    ).format(Math.floor(value));
}
