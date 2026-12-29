import type { IFriend } from '@/common/types';

import {
  useFriendsOnline,
  useFriendsQuery,
  useUnreadMessages,
} from '@/queries/friends.queries';

/** Those who have written first, then those in the game, then by name. */
export function useSortedFriends(): IFriend[] {
  const { data: lists } = useFriendsQuery();
  const online = useFriendsOnline();
  const unread = useUnreadMessages();

  const getRank = (id: string) =>
    Number((unread[id] ?? 0) > 0) * 2 + Number(!!online && id in online);

  return [...(lists?.friends ?? [])].sort(
    (a, b) =>
      getRank(b.id) - getRank(a.id) || a.username.localeCompare(b.username),
  );
}
