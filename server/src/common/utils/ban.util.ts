/** For `where`: the bans that have not run out. */
export const getActiveBanFilter = () => ({
  OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
});

/** Longer than any access token lives; login and refresh ask the database. */
export const BAN_KEY_MAX_TTL_SECONDS = 60 * 60 * 24 * 7;

/**
 * How long the `ban:<userId>` key may live in Redis. It must never outlive the
 * ban itself, or a player stays locked out after the ban has ended.
 */
export const getBanKeyTtl = (
  expiresAt: Date | null | undefined,
  now: number = Date.now(),
): number => {
  if (!expiresAt) return BAN_KEY_MAX_TTL_SECONDS;

  const secondsLeft = Math.ceil((expiresAt.getTime() - now) / 1000);
  return Math.min(Math.max(secondsLeft, 1), BAN_KEY_MAX_TTL_SECONDS);
};
