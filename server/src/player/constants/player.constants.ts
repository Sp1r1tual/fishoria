export const FULL_PROFILE_INCLUDE = {
  gearItems: true,
  consumables: true,
  // Only the keepnet: released fish and trash are not part of the profile.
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
