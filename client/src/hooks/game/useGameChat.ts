import {
  useState,
  useCallback,
  useRef,
  useEffect,
  useMemo,
  useReducer,
} from 'react';

import { useOnlineChat } from '@/hooks/game/useOnlineChat';

import type {
  IChatMessage,
  IPublicPlayerProfile,
  ChatTabType,
} from '@/common/types';

import { useAppSelector } from '@/hooks/core/useAppStore';
import { PlayerService } from '@/services/player.service';

function getMessageIndex(messages: IChatMessage[], id: string | null): number {
  if (!id) return -1;
  return messages.findIndex((m) => m.id === id);
}

interface IChatState {
  activeTab: ChatTabType;
  isMinimized: boolean;
}

type ChatAction =
  | { type: 'SET_TAB'; tab: ChatTabType }
  | { type: 'TOGGLE_MINIMIZED' };

const initialState: IChatState = {
  activeTab: 'events',
  isMinimized: true,
};

function chatReducer(state: IChatState, action: ChatAction): IChatState {
  switch (action.type) {
    case 'SET_TAB':
      return { ...state, activeTab: action.tab, isMinimized: false };
    case 'TOGGLE_MINIMIZED':
      return { ...state, isMinimized: !state.isMinimized };
    default:
      return state;
  }
}

export function useGameChat(
  initialReadPointers: Record<string, string | null>,
) {
  const [state, dispatch] = useReducer(chatReducer, initialState);

  const currentLakeId = useAppSelector((s) => s.game.currentLakeId);
  const messages = useAppSelector((s) => s.online.messages);
  const roomState = useAppSelector((s) => s.online.roomState);
  const readPointers = useAppSelector((s) => s.online.readPointers);
  const chatConnectionStatus = useAppSelector(
    (s) => s.online.chatConnectionStatus,
  );

  const { sendMessage, markAsRead, deleteMessage } =
    useOnlineChat(currentLakeId);

  const [selectedPlayer, setSelectedPlayer] =
    useState<IPublicPlayerProfile | null>(null);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [profileError, setProfileError] = useState(false);

  const handleOpenProfile = useCallback(async (userId: string) => {
    setIsProfileOpen(true);
    setProfileError(false);
    setSelectedPlayer(null);
    try {
      const data = await PlayerService.getOtherProfile(userId);
      setSelectedPlayer(data);
    } catch (error) {
      console.error('[GameChat] Error loading profile:', error);
      setProfileError(true);
    }
  }, []);

  const filteredMessages = useMemo(
    () =>
      messages.filter((msg) =>
        state.activeTab === 'events'
          ? msg.type === 'system'
          : msg.type === 'chat',
      ),
    [messages, state.activeTab],
  );

  const unreadCounts = useMemo(() => {
    const counts = { system: 0, chat: 0 };
    (['system', 'chat'] as const).forEach((type) => {
      const pointer = readPointers[type];
      const idx = getMessageIndex(messages, pointer);
      counts[type] = messages
        .slice(idx + 1)
        .filter((m) => m.type === type).length;
    });
    return counts;
  }, [messages, readPointers]);

  const scrollRef = useRef<HTMLDivElement>(null);
  const isScrolledUpRef = useRef(false);

  const handleScroll = useCallback(() => {
    if (!scrollRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollRef.current;
    isScrolledUpRef.current = scrollHeight - scrollTop - clientHeight > 10;
  }, []);

  const scrollToBottom = useCallback((force = false) => {
    if (scrollRef.current && (force || !isScrolledUpRef.current)) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [scrollToBottom, messages, state.activeTab, state.isMinimized]);

  const observerRef = useRef<IntersectionObserver | null>(null);

  const messagesRef = useRef(messages);
  const readPointersRef = useRef(readPointers);
  const isMinimizedRef = useRef(state.isMinimized);

  useEffect(() => {
    messagesRef.current = messages;
    readPointersRef.current = readPointers;
    isMinimizedRef.current = state.isMinimized;
  }, [messages, readPointers, state.isMinimized]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (isMinimizedRef.current) return;

        let maxChatIdx = -1;
        let maxChatId: string | null = null;

        let maxSystemIdx = -1;
        let maxSystemId: string | null = null;

        const currentMessages = messagesRef.current;
        const currentPointers = readPointersRef.current;

        for (const entry of entries) {
          if (!entry.isIntersecting) continue;

          const id = entry.target.getAttribute('data-msg-id');
          const type = entry.target.getAttribute('data-msg-type') as
            | 'chat'
            | 'system';
          if (!id || !type) continue;

          const msgIdx = getMessageIndex(currentMessages, id);
          const currentPointerIdx = getMessageIndex(
            currentMessages,
            currentPointers[type] || null,
          );

          if (msgIdx > currentPointerIdx) {
            if (type === 'chat' && msgIdx > maxChatIdx) {
              maxChatIdx = msgIdx;
              maxChatId = id;
            } else if (type === 'system' && msgIdx > maxSystemIdx) {
              maxSystemIdx = msgIdx;
              maxSystemId = id;
            }
          }
        }

        if (maxChatId) markAsRead(maxChatId, 'chat');
        if (maxSystemId) markAsRead(maxSystemId, 'system');
      },
      { threshold: 0.1, root: scrollRef.current },
    );

    observerRef.current = observer;

    return () => observer.disconnect();
  }, [markAsRead]);

  useEffect(() => {
    if (state.isMinimized || !scrollRef.current || !observerRef.current) return;

    const observer = observerRef.current;
    const container = scrollRef.current;
    const timer = setTimeout(() => {
      container
        .querySelectorAll('[data-msg-id]')
        .forEach((el) => observer.observe(el));
    }, 100);

    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, [messages, state.isMinimized, state.activeTab]);

  useEffect(() => {
    if (state.isMinimized || isScrolledUpRef.current) return;

    if (filteredMessages.length > 0) {
      const lastMsg = filteredMessages[filteredMessages.length - 1];
      const currentPointerIdx = getMessageIndex(
        messages,
        readPointers[lastMsg.type] || null,
      );
      const lastMsgIdx = getMessageIndex(messages, lastMsg.id);

      if (lastMsgIdx > currentPointerIdx) {
        markAsRead(lastMsg.id, lastMsg.type);
      }
    }
  }, [messages, filteredMessages, readPointers, state.isMinimized, markAsRead]);

  const [prevReadPointers, setPrevReadPointers] = useState(readPointers);
  const [sessionPointers, setSessionPointers] = useState<{
    chat: string | null;
    system: string | null;
  }>({
    chat: initialReadPointers['chat'] || null,
    system: initialReadPointers['system'] || null,
  });

  if (readPointers !== prevReadPointers) {
    setPrevReadPointers(readPointers);
    let changed = false;
    const next = { ...sessionPointers };
    if (!next.chat && readPointers['chat']) {
      next.chat = readPointers['chat'];
      changed = true;
    }
    if (!next.system && readPointers['system']) {
      next.system = readPointers['system'];
      changed = true;
    }
    if (changed) {
      setSessionPointers(next);
    }
  }

  const currentChatType = state.activeTab === 'events' ? 'system' : 'chat';

  const firstUnreadIdx = useMemo(() => {
    const sessionPointer = sessionPointers[currentChatType];
    if (!sessionPointer) return -1;
    const sessionIdxInAll = getMessageIndex(messages, sessionPointer);
    return filteredMessages.findIndex(
      (m) => getMessageIndex(messages, m.id) > sessionIdxInAll,
    );
  }, [filteredMessages, sessionPointers, currentChatType, messages]);

  const handleSendMessage = useCallback(
    (text: string) => {
      sendMessage(text);
      dispatch({ type: 'SET_TAB', tab: 'messages' });
      scrollToBottom(true);
    },
    [sendMessage, scrollToBottom],
  );

  const setTab = useCallback(
    (tab: ChatTabType) => dispatch({ type: 'SET_TAB', tab }),
    [],
  );
  const toggleMinimized = useCallback(
    () => dispatch({ type: 'TOGGLE_MINIMIZED' }),
    [],
  );

  return {
    state,
    filteredMessages,
    unreadCounts,
    onlineCount: roomState?.onlineCount ?? 0,
    connectionStatus: chatConnectionStatus,
    firstUnreadIdx,
    selectedPlayer,
    isProfileOpen,
    profileError,
    handleOpenProfile,
    setIsProfileOpen,
    scrollRef,
    handleScroll,
    scrollToBottom,
    handleSendMessage,
    deleteMessage,
    setTab,
    toggleMinimized,
  };
}
