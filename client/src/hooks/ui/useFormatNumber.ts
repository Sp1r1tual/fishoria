import { useTranslation } from 'react-i18next';

export function useFormatNumber() {
  const { language } = useTranslation().i18n;

  return (value: number) =>
    new Intl.NumberFormat(language).format(Math.floor(value));
}
