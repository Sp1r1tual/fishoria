/** 0–100, also when there is nothing to divide by. */
export const getPercent = (value: number, max: number): number =>
  max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
