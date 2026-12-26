import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { getAchievementsQuery } from '@/queries/achievement.queries';
import { getQuestsQuery } from '@/queries/quest.queries';

/**
 * Asks for the data of the next pages in advance, so they open without
 * skeletons. A failure is of no matter here: the page asks again by itself.
 */
export function usePagesPrefetch(isReady: boolean) {
  const queryClient = useQueryClient();
  const { i18n } = useTranslation();
  const { language } = i18n;

  useEffect(() => {
    if (!isReady) return;
    const meta = { isPrefetch: true };
    void queryClient.prefetchQuery({ ...getQuestsQuery(language), meta });
    void queryClient.prefetchQuery({ ...getAchievementsQuery(language), meta });
  }, [isReady, language, queryClient]);
}
