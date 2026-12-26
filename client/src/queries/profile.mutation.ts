import {
  useMutation,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import type { AxiosError } from 'axios';

import type { IPlayerProfile } from '@/common/types';

import { updateProfilePreservingGear } from '@/common/utils/gear.util';

import { PLAYER_KEYS } from './player.queries';
import { QUEST_KEYS } from './quest.queries';

/**
 * Puts the profile from the server in place of the known one. The gear in use
 * stays as the player has it: a change of it may still be on its way.
 */
export const mergeServerProfile = (
  queryClient: QueryClient,
  data: IPlayerProfile,
) =>
  queryClient.setQueryData<IPlayerProfile>(PLAYER_KEYS.profile(), (old) =>
    updateProfilePreservingGear(old, data),
  );

interface IProfileMutationOptions<TVariables> {
  /** Without a profile in the answer nothing is changed by it. */
  mutationFn: (variables: TVariables) => Promise<IPlayerProfile | null>;
  /**
   * Makes of the profile what it will most likely be, before the server
   * answers. It gets a copy that may be changed.
   */
  predict: (profile: IPlayerProfile, variables: TVariables) => void;
  /** The server was asked about the gear in use: its word is the last one. */
  isAboutGear?: boolean;
}

/**
 * An action of the player that is seen at once. When the server refuses it,
 * the profile becomes what it was.
 */
export function useProfileMutation<TVariables>({
  mutationFn,
  predict,
  isAboutGear = false,
}: IProfileMutationOptions<TVariables>) {
  const queryClient = useQueryClient();
  const queryKey = PLAYER_KEYS.profile();

  return useMutation<
    IPlayerProfile | null,
    AxiosError<{ message?: string }>,
    TVariables,
    { previous: IPlayerProfile | undefined }
  >({
    mutationFn,
    onMutate: async (variables) => {
      // Cancel first: a profile fetch still in flight would otherwise land
      // after the optimistic update and undo it.
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<IPlayerProfile>(queryKey);

      if (previous) {
        const next = structuredClone(previous);
        predict(next, variables);
        queryClient.setQueryData(queryKey, next);
      }
      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKey, context.previous);
      }
      // The previous profile may hold choices the server never got (they are
      // sent together on leaving the page): ask what it really has.
      if (isAboutGear) queryClient.invalidateQueries({ queryKey });
    },
    onSuccess: (data) => {
      if (!data) return;
      if (isAboutGear) queryClient.setQueryData(queryKey, data);
      else mergeServerProfile(queryClient, data);

      if (data.playerQuests) {
        queryClient.setQueryData(QUEST_KEYS.all, data.playerQuests);
      }
    },
  });
}
