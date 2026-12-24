import { useTranslation } from 'react-i18next';

/** Groups the digits as the language does: "20 000" or "20,000". */
export function useFormatNumber() {
  const { language } = useTranslation().i18n;

  return (value: number) =>
    new Intl.NumberFormat(language).format(Math.floor(value));
}
