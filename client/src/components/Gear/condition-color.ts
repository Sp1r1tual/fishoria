/** The same for what is left of a thing and of the metres of a line. */
export const getConditionColor = (left: number, worn = 50): string => {
  if (left < 20) return '#f87171';
  return left < worn ? '#fbbf24' : '#4ade80';
};
