/**
 * Returns the difference in calendar days between date1 and date2 (date1 - date2).
 * It ignores the time portion and only compares the calendar dates.
 */
export const getDaysDifference = (date1: Date, date2: Date): number => {
  // Date.UTC on the local calendar date: every day is exactly 24 hours long,
  // also the ones on which the clocks change.
  const calendarDay = (d: Date) =>
    Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());

  return (calendarDay(date1) - calendarDay(date2)) / (1000 * 60 * 60 * 24);
};
