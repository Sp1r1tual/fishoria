import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  NewsletterService,
  type INewsletterSubscription,
} from '../services/newsletter.service';

export const NEWSLETTER_KEYS = {
  all: ['newsletter'] as const,
};

export const useNewsletterQuery = () =>
  useQuery({
    queryKey: NEWSLETTER_KEYS.all,
    queryFn: NewsletterService.getSubscription,
    // It can also change outside the game, by a link in a letter.
    staleTime: 0,
  });

export const useNewsletterMutation = () => {
  const queryClient = useQueryClient();
  const queryKey = NEWSLETTER_KEYS.all;

  return useMutation({
    mutationFn: NewsletterService.updateSubscription,
    onMutate: async (isSubscribed) => {
      await queryClient.cancelQueries({ queryKey });
      const previous =
        queryClient.getQueryData<INewsletterSubscription>(queryKey);
      queryClient.setQueryData(queryKey, { isSubscribed });
      return { previous };
    },
    onError: (_error, _isSubscribed, context) => {
      queryClient.setQueryData(queryKey, context?.previous);
    },
    onSuccess: (data) => {
      queryClient.setQueryData(queryKey, data);
    },
  });
};
