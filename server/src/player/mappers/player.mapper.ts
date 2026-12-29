import type { IQuestCondition } from '../../quest/entities/quest.entity';
import { getConditionLabel } from '../../quest/utils/condition-label.util';

/** In the language of the player, in English or in whatever there is. */
const pickTranslation = <T extends { language?: string }>(
  translations: T[],
  language: string,
): T | undefined =>
  translations.find((t) => t.language === language) ||
  translations.find((t) => t.language === 'en') ||
  translations[0];

interface IRawAchievement {
  id: string;
  code: string;
  imageUrl: string | null;
  translations?: { language?: string; title: string; description: string }[];
}

interface IRawPlayerAchievement {
  achievement: IRawAchievement;
}

interface IRawQuest {
  translations: { language: string; title: string; description: string }[];
  conditions: unknown;
}

export const mapPlayerProfile = <
  T extends {
    playerAchievements?: unknown[];
    playerQuests?: unknown[];
    user?: { language?: string | null };
  },
>(
  profile: T | null,
  overrideLang?: string,
) => {
  if (!profile) return null;

  const userLang = overrideLang || profile.user?.language || 'en';

  return {
    ...profile,
    playerAchievements: (
      (profile.playerAchievements as IRawPlayerAchievement[]) || []
    ).map((pa) => {
      const achievement = pa.achievement || {};
      const translations = achievement.translations || [];
      const translation = pickTranslation(translations, userLang);

      return {
        ...pa,
        achievement: {
          ...achievement,
          title: translation?.title || '',
          description: translation?.description || '',
        },
      };
    }),

    playerQuests: (
      (profile.playerQuests as {
        quest: IRawQuest;
      }[]) || []
    ).map((pq) => {
      const quest = pq.quest || ({} as IRawQuest);
      const translations = quest.translations || [];
      const translation = pickTranslation(translations, userLang);

      const title = translation?.title || 'Quest';
      const language = translation?.language || 'en';

      const rawConditions = (quest.conditions as IQuestCondition[]) || [];
      const conditions = rawConditions.map(
        (c) => c && { ...c, label: getConditionLabel(c.label, language) },
      );

      return {
        ...pq,
        quest: {
          ...quest,
          title,
          description: translation?.description || '',
          conditions,
        },
      };
    }),
  };
};
