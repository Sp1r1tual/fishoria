import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import type {
  FriendActionType,
  FriendRelationType,
  IFriendLists,
} from '@/common/types';

import { useAppSelector } from '@/hooks/core/useAppStore';
import { FriendsService } from '@/services/friends.service';

/** With a connection the online server tells about the changes at once. */
const LISTS_REFRESH_MS = { connected: 5 * 60_000, alone: 60_000 };
const ONLINE_REFRESH_MS = 30_000;

export const FRIENDS_KEYS = {
  lists: ['friends', 'lists'] as const,
  online: ['friends', 'online'] as const,
  unread: ['friends', 'unread'] as const,
  messages: (friendId: string) => ['friends', 'messages', friendId] as const,
  stats: (friendId: string) => ['friends', 'stats', friendId] as const,
  search: (query: string) => ['friends', 'search', query] as const,
};

const useIsConnected = () =>
  useAppSelector((s) => s.online.connectionStatus === 'online');

export const useFriendsQuery = () => {
  const isAuthenticated = useAppSelector((s) => s.auth.isAuthenticated);
  const isConnected = useIsConnected();

  return useQuery({
    queryKey: FRIENDS_KEYS.lists,
    queryFn: FriendsService.getAll,
    enabled: isAuthenticated,
    staleTime: LISTS_REFRESH_MS.alone / 2,
    refetchInterval: LISTS_REFRESH_MS[isConnected ? 'connected' : 'alone'],
    retry: false,
  });
};

/** What the online server knows is not asked for without friends. */
const useCanAskAboutFriends = () => {
  const isConnected = useIsConnected();
  const { data: hasFriends = false } = useQuery({
    queryKey: FRIENDS_KEYS.lists,
    queryFn: FriendsService.getAll,
    enabled: false,
    select: ({ friends }: IFriendLists) => friends.length > 0,
  });
  return isConnected && hasFriends;
};

/** `undefined` while it is not known who is in the game. */
export const useFriendsOnline = () => {
  const isEnabled = useCanAskAboutFriends();
  const { data } = useQuery({
    queryKey: FRIENDS_KEYS.online,
    queryFn: FriendsService.getOnline,
    enabled: isEnabled,
    refetchInterval: ONLINE_REFRESH_MS,
    retry: false,
    meta: { isPrefetch: true },
  });
  return isEnabled ? data : undefined;
};

/** How many messages wait for the player, by friends. */
export const useUnreadMessages = (): Record<string, number> => {
  const { data } = useQuery({
    queryKey: FRIENDS_KEYS.unread,
    queryFn: FriendsService.getUnread,
    enabled: useCanAskAboutFriends(),
    staleTime: Infinity,
    retry: false,
    meta: { isPrefetch: true },
  });
  return data ?? {};
};

/** Requests and unread messages together: what is worth a look. */
export const useFriendsNews = (): number => {
  const { data: lists } = useFriendsQuery();
  const unread = useUnreadMessages();
  if (!lists) return 0;
  return lists.friends.reduce(
    (sum, { id }) => sum + (unread[id] ?? 0),
    lists.incoming.length,
  );
};

export const useMessagesQuery = (friendId: string) =>
  useQuery({
    queryKey: FRIENDS_KEYS.messages(friendId),
    queryFn: () => FriendsService.getMessages(friendId),
    enabled: useIsConnected(),
    staleTime: 0,
    refetchOnMount: 'always',
    retry: 1,
    meta: { isPrefetch: true },
  });

export const useFriendStats = (friendId: string) =>
  useQuery({
    queryKey: FRIENDS_KEYS.stats(friendId),
    queryFn: () => FriendsService.getStats(friendId),
    staleTime: 60_000,
    retry: false,
  });

export const usePlayerSearch = (query: string) =>
  useQuery({
    queryKey: FRIENDS_KEYS.search(query),
    queryFn: () => FriendsService.search(query),
    enabled: query.length > 0,
    placeholderData: keepPreviousData,
    retry: false,
  });

export const useFriendMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      action,
      userId,
    }: {
      action: FriendActionType;
      userId: string;
    }) => FriendsService.change(action, userId),
    onSuccess: async (lists, { userId }) => {
      FriendsService.notify(userId);
      // Lists asked for before the change would bring the old state back.
      await queryClient.cancelQueries({ queryKey: FRIENDS_KEYS.lists });
      queryClient.setQueryData(FRIENDS_KEYS.lists, lists);
      void queryClient.invalidateQueries({ queryKey: FRIENDS_KEYS.online });
    },
    // The other player may have changed something first.
    onError: () =>
      queryClient.invalidateQueries({ queryKey: FRIENDS_KEYS.lists }),
  });
};

export const getRelation = (
  lists: IFriendLists,
  userId: string,
): FriendRelationType => {
  const isIn = (list: { id: string }[]) => list.some(({ id }) => id === userId);
  if (isIn(lists.friends)) return 'friend';
  if (isIn(lists.incoming)) return 'incoming';
  if (isIn(lists.blocked)) return 'blocked';
  return isIn(lists.outgoing) ? 'outgoing' : 'none';
};
