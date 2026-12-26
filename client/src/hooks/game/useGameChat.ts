import { useEffect, useRef, useState } from 'react';

import type { ChatTabType, IChatMessage } from '@/common/types';

import { useAppSelector } from '@/hooks/core/useAppStore';
import { useOnlineChat } from '@/hooks/game/useOnlineChat';

const TYPES = {
  events: 'system',
  messages: 'chat',
} as const satisfies Record<ChatTabType, IChatMessage['type']>;

/** So near the end counts as the end. */
const END_PX = 24;

/** From `msg_<time>_<user>`. Works also when the message is deleted. */
const getTime = (id: string | undefined): number =>
  Number(id?.split('_')[1]) || 0;

/** The messages of the lake: the tabs, what is read and the scrolling. */
export function useGameChat() {
  const lakeId = useAppSelector((s) => s.game.currentLakeId);
  const messages = useAppSelector((s) => s.online.messages);
  const readPointers = useAppSelector((s) => s.online.readPointers);
  const { sendMessage, deleteMessage, markAsRead } = useOnlineChat(lakeId);

  const [tab, setTab] = useState<ChatTabType>('events');
  const [isOpen, setIsOpen] = useState(false);
  const [isAtEnd, setIsAtEnd] = useState(true);
  /** The line "new messages" stands above it until the tab is left. */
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

  // Who reads the end stays at the end.
  useEffect(() => {
    if (!isOpen || !isAtEnd) return;
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [lastId, tab, isOpen, isAtEnd]);

  const isLastUnread = getTime(lastId) > getTime(readPointers[type]);

  useEffect(() => {
    if (isOpen && isAtEnd && lastId && isLastUnread) markAsRead(lastId, type);
  }, [isOpen, isAtEnd, lastId, isLastUnread, type, markAsRead]);

  return {
    tab,
    isOpen,
    isAtEnd,
    shown,
    firstUnreadId,
    unread: {
      events: getUnread('events').length,
      messages: getUnread('messages').length,
    },
    listRef,
    open,
    toggle: () => (isOpen ? setIsOpen(false) : open(tab)),
    goToEnd: () => setIsAtEnd(true),
    handleScroll,
    send,
    deleteMessage,
  };
}
