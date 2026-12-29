export const getXpNeededForLevel = (level: number): number => {
  return Math.floor(100 * Math.pow(level, 1.7));
};

/** The experience is counted from the start of the level. */
export const gainXp = (
  { level, xp }: { level: number; xp: number },
  gained: number,
): { level: number; xp: number } => {
  let newLevel = level;
  let newXp = xp + gained;
  while (newXp >= getXpNeededForLevel(newLevel)) {
    newXp -= getXpNeededForLevel(newLevel);
    newLevel += 1;
  }
  return { level: newLevel, xp: newXp };
};
