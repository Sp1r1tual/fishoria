import { timingSafeEqual } from 'crypto';

/** Takes the same time wherever the strings differ. */
export const isSameSecret = (a: string, b: string): boolean => {
  const [first, second] = [Buffer.from(a), Buffer.from(b)];
  return first.length === second.length && timingSafeEqual(first, second);
};
