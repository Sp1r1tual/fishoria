import i18n from '@/i18n';

type DateFormatType = 'date' | 'time';

/** A date in words for the month, so 03/09 cannot be read two ways. */
const FORMATS: Record<DateFormatType, Intl.DateTimeFormatOptions> = {
  date: { dateStyle: 'medium' },
  time: { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' },
};

/** Formats by the language of the interface, not of the browser. */
export function formatDate(
  date: string | Date | undefined,
  format: DateFormatType = 'date',
  locale: string = i18n.language,
): string {
  if (!date) return '';

  const d = new Date(date);

  if (isNaN(d.getTime())) return String(date);

  return d.toLocaleString(locale, FORMATS[format]);
}
