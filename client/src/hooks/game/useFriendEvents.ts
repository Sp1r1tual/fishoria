import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import type {
  IDirectMessage,
  IFriendLists,
  IIncomingDirectMessage,
} from '@/common/types';

import { useAppDispatch, useAppSelector } from '@/hooks/core/useAppStore';
import { FRIENDS_KEYS, useFriendsQuery } from '@/queries/friends.queries';
import { getChatSocket } from '@/services/socket.service';
import { addToast } from '@/store/slices/uiSlice';

const MAX_TOAST_TEXT = 80;
const MESSAGE_TOAST_MS = 5000;

/** Tells about new requests, new friends and messages, wherever the player is. */
export function useFriendEvents() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const { data: lists } = useFriendsQuery();
  const userId = useAppSelector((s) => s.auth.user?.id);
  const isConnected = useAppSelector(
    (s) => s.online.connectionStatus === 'online',
  );
  const openId = useAppSelector((s) => s.ui.conversation?.id);
  const openIdRef = useRef(openId);
  useEffect(() => {
    openIdRef.current = openId;
  });

  const knownRef = useRef<IFriendLists>(undefined);
  useEffect(() => {
    const known = knownRef.current;
    knownRef.current = lists;
    // What was there before the game has opened is in the badge.
    if (!known || !lists) return;

    const tell = (key: string, name: string) =>
      dispatch(addToast({ type: 'info', message: t(key, { name }) }));

    for (const { id, username } of lists.incoming) {
      if (!known.incoming.some((p) => p.id === id)) {
        tell('friends.wants', username);
      }
    }
    for (const { id, username } of lists.friends) {
      if (known.outgoing.some((p) => p.id === id)) {
        tell('friends.nowFriends', username);
      }
    }
  }, [lists, dispatch, t]);

  useEffect(() => {
    if (!isConnected || !userId) return;
    const socket = getChatSocket();

    const refresh = (queryKey: readonly string[]) =>
      void queryClient.invalidateQueries({ queryKey });
    // Something may have come while there was no connection.
    refresh(FRIENDS_KEYS.unread);
    refresh(['friends', 'messages']);

    const onChanged = () => {
      refresh(FRIENDS_KEYS.lists);
      refresh(FRIENDS_KEYS.online);
    };

    const onMessage = (message: IIncomingDirectMessage) => {
      const { senderId, recipientId, text } = message;
      const friendId = senderId === userId ? recipientId : senderId;

      const queryKey = FRIENDS_KEYS.messages(friendId);
      queryClient.setQueryData<IDirectMessage[]>(queryKey, (old) =>
        old && !old.some(({ id }) => id === message.id)
          ? [...old, message]
          : old,
      );
      // The answer on its way may be from before this message.
      if (queryClient.isFetching({ queryKey })) refresh(queryKey);
      if (senderId === userId) return;

      queryClient.setQueryData<Record<string, number>>(
        FRIENDS_KEYS.unread,
        (old) => ({ ...old, [friendId]: (old?.[friendId] ?? 0) + 1 }),
      );
      if (openIdRef.current === friendId) return;

      const name = queryClient
        .getQueryData<IFriendLists>(FRIENDS_KEYS.lists)
        ?.friends.find(({ id }) => id === friendId)?.username;
      const short =
        text.length > MAX_TOAST_TEXT
          ? `${text.slice(0, MAX_TOAST_TEXT)}…`
          : text;
      dispatch(
        addToast({
          type: 'info',
          message: name ? `${name}: ${short}` : short,
          duration: MESSAGE_TOAST_MS,
        }),
      );
    };

    // Read in another tab or on another device.
    const onRead = ({ friendId }: { friendId: string }) =>
      queryClient.setQueryData<Record<string, number>>(
        FRIENDS_KEYS.unread,
        (old) => ({ ...old, [friendId]: 0 }),
      );

    const onSeen = ({ friendId, ids }: { friendId: string; ids: string[] }) => {
      const queryKey = FRIENDS_KEYS.messages(friendId);
      const readAt = new Date().toISOString();
      queryClient.setQueryData<IDirectMessage[]>(queryKey, (old) =>
        old?.map((message) =>
          ids.includes(message.id) ? { ...message, readAt } : message,
        ),
      );
      if (queryClient.isFetching({ queryKey })) refresh(queryKey);
    };

    socket.on('friends:changed', onChanged);
    socket.on('dm:message', onMessage);
    socket.on('dm:read', onRead);
    socket.on('dm:seen', onSeen);
    return () => {
      socket.off('friends:changed', onChanged);
      socket.off('dm:message', onMessage);
      socket.off('dm:read', onRead);
      socket.off('dm:seen', onSeen);
    };
  }, [isConnected, userId, queryClient, dispatch]);
}
