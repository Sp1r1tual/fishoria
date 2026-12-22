export type RangeType = readonly [from: number, to: number];

export const randomIn = ([from, to]: RangeType): number =>
  from + Math.random() * (to - from);
