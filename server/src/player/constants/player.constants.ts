export const FULL_PROFILE_INCLUDE = {
  gearItems: true,
  consumables: true,
  fishCatches: { where: { isReleased: false } },
  lakeStats: true,
  playerQuests: {
    include: {
      quest: {
        include: {
          translations: true,
        },
      },
    },
  },
  playerAchievements: {
    include: {
      achievement: {
        include: {
          translations: true,
        },
      },
    },
  },
  user: {
    select: {
      id: true,
      email: true,
      username: true,
      avatar: true,
      role: true,
      isActivated: true,
      language: true,
      createdAt: true,
    },
  },
} as const;

/** What other players may see. No email, inventory or catches. */
export const PUBLIC_PROFILE_SELECT = {
  id: true,
  userId: true,
  level: true,
  createdAt: true,
  user: {
    select: {
      id: true,
      username: true,
      avatar: true,
      role: true,
      createdAt: true,
    },
  },
  playerAchievements: {
    select: {
      id: true,
      achievementId: true,
      createdAt: true,
    },
  },
} as const;

/** Where the profile keeps the uid of what is in use. */
export const EQUIPPED_FIELDS = {
  rod: 'equippedRodUid',
  reel: 'equippedReelUid',
  line: 'equippedLineUid',
  hook: 'equippedHookUid',
} as const;
