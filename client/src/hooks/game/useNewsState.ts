import { useCallback, useMemo } from 'react';

import { useAppDispatch, useAppSelector } from '@/hooks/core/useAppStore';

import { useNewsQuery } from '@/queries/news.queries';
import { markRead, markAllRead } from '@/store/slices/newsSlice';

export function useNewsState() {
  const dispatch = useAppDispatch();
  const { data: news = [], isLoading, isError, refetch } = useNewsQuery();
  const readIds = useAppSelector((state) => state.news.readIds);

  const markAsRead = useCallback(
    (id: string) => {
      dispatch(markRead(id));
    },
    [dispatch],
  );

  const markAllAsRead = useCallback(() => {
    dispatch(markAllRead(news.map((n) => n.id)));
  }, [news, dispatch]);

  const hasUnread = useMemo(() => {
    const readSet = new Set(readIds);
    return news.some((n) => !readSet.has(n.id));
  }, [news, readIds]);

  return {
    news,
    isLoading,
    /** Nothing could be loaded at all. */
    isError: isError && news.length === 0,
    refetch,
    readIds,
    markAsRead,
    markAllAsRead,
    hasUnread,
  };
}
