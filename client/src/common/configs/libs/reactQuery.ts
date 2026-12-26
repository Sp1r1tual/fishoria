import { QueryClient, QueryCache, MutationCache } from '@tanstack/react-query';

import i18n from '@/i18n';
import { store } from '@/store/store';
import { addToast } from '@/store/slices/uiSlice';
import { isServerDownError, isShownByCaller } from '@/common/utils/http.util';

const SERVER_UNAVAILABLE_PATH = '/server-unavailable';

const openServerUnavailablePage = () => {
  // Imported lazily: the router pulls in the whole app, which uses this file.
  void import('@/router/router').then(({ router }) => {
    if (router.state.location.pathname !== SERVER_UNAVAILABLE_PATH) {
      void router.navigate(SERVER_UNAVAILABLE_PATH);
    }
  });
};

export const queryClient = new QueryClient({
  queryCache: new QueryCache({
    // Only when there is nothing to show: a failed background refetch keeps
    // the cached data on screen.
    onError: (error, query) => {
      if (
        isServerDownError(error) &&
        !isShownByCaller(error) &&
        !query.meta?.isPrefetch &&
        query.state.data === undefined
      ) {
        openServerUnavailablePage();
      }
    },
  }),
  mutationCache: new MutationCache({
    // A failed action (a catch, a purchase) must not take the player out of
    // the game: the mutation rolls its optimistic update back, and a toast
    // says why.
    onError: (error) => {
      if (isServerDownError(error) && !isShownByCaller(error)) {
        store.dispatch(
          addToast({
            type: 'error',
            message: i18n.t('common.serverUnavailable'),
          }),
        );
      }
    },
  }),
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      gcTime: 1000 * 60 * 10,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});
