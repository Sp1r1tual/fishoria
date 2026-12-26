import i18n from '@/i18n';

type DateFormatType = 'date' | 'time';

const FORMATS: Record<DateFormatType, Intl.DateTimeFormatOptions> = {
  date: { dateStyle: 'medium' },
  time: { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' },
};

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
