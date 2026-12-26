import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { $mainApi } from '@/http/axios';

export const ACHIEVEMENT_KEYS = {
  all: ['achievements'] as const,
};

const AchievementService = {
  getAchievements: async (lang?: string) => {
    const { data } = await $mainApi.get('/achievements', {
      params: lang ? { lang } : {},
    });
    return data;
  },
};

export const getAchievementsQuery = (language: string) => ({
  queryKey: ACHIEVEMENT_KEYS.all,
  queryFn: () => AchievementService.getAchievements(language),
});

export const useAchievements = () => {
  const { i18n } = useTranslation();
  const language = i18n.language;

  return useQuery({
    ...getAchievementsQuery(language),
    placeholderData: keepPreviousData,
  });
};
