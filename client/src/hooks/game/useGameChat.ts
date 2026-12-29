import { useEffect, useRef, useState } from 'react';

import type { ChatTabType, IChatMessage } from '@/common/types';

import { useAppSelector } from '@/hooks/core/useAppStore';
import { useOnlineChat } from '@/hooks/game/useOnlineChat';
import { useFriendsNews, useFriendsQuery } from '@/queries/friends.queries';

const TYPES: Record<ChatTabType, IChatMessage['type'] | null> = {
  events: 'system',
  messages: 'chat',
  // The friends are not a list of messages of the lake.
  friends: null,
};

const END_PX = 24;

/** From `msg_<time>_<user>`. Works also when the message is deleted. */
const getTime = (id: string | undefined): number =>
  Number(id?.split('_')[1]) || 0;

export function useGameChat() {
  const lakeId = useAppSelector((s) => s.game.currentLakeId);
  const allMessages = useAppSelector((s) => s.online.messages);
  const { data: friendLists } = useFriendsQuery();
  const friendsNews = useFriendsNews();
  const readPointers = useAppSelector((s) => s.online.readPointers);
  const { sendMessage, deleteMessage, markAsRead } = useOnlineChat(lakeId);

  const messages = allMessages.filter(
    ({ type, userId, isModerator }) =>
      type !== 'chat' ||
      // The warnings of moderators are for everybody.
      isModerator ||
      !friendLists?.blocked.some(({ id }) => id === userId),
  );

  const [tab, setTab] = useState<ChatTabType>('events');
  const [isOpen, setIsOpen] = useState(false);
  const [isAtEnd, setIsAtEnd] = useState(true);
  const [firstUnreadId, setFirstUnreadId] = useState<string>();
  const listRef = useRef<HTMLDivElement>(null);

  const type = TYPES[tab];
  const shown = messages.filter((message) => message.type === type);
  const lastId = shown.at(-1)?.id;

  const getUnread = (of: ChatTabType) =>
    messages.filter(
      ({ id, type }) =>
        type === TYPES[of] && getTime(id) > getTime(readPointers[type]),
    );

  const open = (next: ChatTabType) => {
    if (isOpen && next === tab) return;
    setFirstUnreadId(getUnread(next)[0]?.id);
    setTab(next);
    setIsOpen(true);
    setIsAtEnd(true);
  };

  const handleScroll = () => {
    const list = listRef.current;
    if (!list) return;
    setIsAtEnd(list.scrollHeight - list.scrollTop - list.clientHeight < END_PX);
  };

  const send = async (text: string): Promise<boolean> => {
    const isSent = await sendMessage(text);
    if (isSent) open('messages');
    if (isSent) setIsAtEnd(true);
    return isSent;
  };

  useEffect(() => {
    const list = listRef.current;
    if (!list || !isOpen || !isAtEnd) return;
    // Also when the on-screen keyboard makes the list lower.
    const observer = new ResizeObserver(() =>
      list.scrollTo({ top: list.scrollHeight }),
    );
    observer.observe(list);
    list.scrollTo({ top: list.scrollHeight });
    return () => observer.disconnect();
  }, [lastId, tab, isOpen, isAtEnd]);

  const isLastUnread = !!type && getTime(lastId) > getTime(readPointers[type]);

  useEffect(() => {
    if (isOpen && isAtEnd && lastId && type && isLastUnread) {
      markAsRead(lastId, type);
    }
  }, [isOpen, isAtEnd, lastId, isLastUnread, type, markAsRead]);

  const unreadMessages = getUnread('messages');

  return {
    tab,
    isOpen,
    isAtEnd,
    shown,
    firstUnreadId,
    unread: {
      events: getUnread('events').length,
      messages: unreadMessages.length,
      friends: friendsNews,
    },
    newMessage: unreadMessages.at(-1),
    listRef,
    open,
    openNew: () => {
      // A request may wait for days, so it does not lead to the friends.
      const requests = friendLists?.incoming.length ?? 0;
      if (friendsNews > requests) open('friends');
      else open(unreadMessages.length > 0 ? 'messages' : tab);
    },
    close: () => setIsOpen(false),
    toggle: () => (isOpen ? setIsOpen(false) : open(tab)),
    goToEnd: () => setIsAtEnd(true),
    handleScroll,
    send,
    deleteMessage,
  };
}
