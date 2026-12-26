import { useEffect, useRef, useCallback } from 'react';

import type {
  IChatMessage,
  IChatRoomState,
  IChatHistoryResponse,
} from '@/common/types';

import { useAppDispatch, useAppSelector } from '@/hooks/core/useAppStore';
import {
  addChatMessage,
  setChatHistory,
  setReadPointer,
  setRoomState,
  setCurrentChatLakeId,
  clearChat,
  deleteChatMessage,
} from '@/store/slices/onlineSlice';

import { getChatSocket } from '@/services/socket.service';

const ANSWER_TIMEOUT_MS = 5000;

export function useOnlineChat(lakeId: string | null) {
  const dispatch = useAppDispatch();
  const isAuthenticated = useAppSelector((s) => s.auth.isAuthenticated);
  const currentUser = useAppSelector((s) => s.auth.user);
  const onlineMode = useAppSelector((s) => s.settings.onlineMode);
  const chatConnectionStatus = useAppSelector(
    (s) => s.online.chatConnectionStatus,
  );
  const joinedRef = useRef(false);

  useEffect(() => {
    if (
      !isAuthenticated ||
      !onlineMode ||
      !lakeId ||
      chatConnectionStatus !== 'online'
    ) {
      if (joinedRef.current) {
        dispatch(clearChat());
        joinedRef.current = false;
      }
      return;
    }

    const socket = getChatSocket();

    const onHistory = (response: IChatHistoryResponse) => {
      dispatch(setChatHistory(response));
    };

    const onMessage = (message: IChatMessage) => {
      dispatch(addChatMessage(message));
      if (message.userId === currentUser?.id) {
        dispatch(setReadPointer({ type: message.type, messageId: message.id }));
      }
    };

    const onRoomState = (state: IChatRoomState) => {
      dispatch(setRoomState(state));
    };

    const onMessageDeleted = (data: { messageId: string }) => {
      dispatch(deleteChatMessage(data.messageId));
    };

    socket.on('chat:history', onHistory);
    socket.on('chat:message', onMessage);
    socket.on('chat:event', onMessage);
    socket.on('chat:message_deleted', onMessageDeleted);
    socket.on('chat:room_state', onRoomState);

    dispatch(setCurrentChatLakeId(lakeId));
    socket.emit('chat:join', { lakeId });
    joinedRef.current = true;

    return () => {
      socket.off('chat:history', onHistory);
      socket.off('chat:message', onMessage);
      socket.off('chat:event', onMessage);
      socket.off('chat:message_deleted', onMessageDeleted);
      socket.off('chat:room_state', onRoomState);

      socket.emit('chat:leave');

      dispatch(clearChat());
      joinedRef.current = false;
    };
  }, [
    lakeId,
    isAuthenticated,
    currentUser?.id,
    onlineMode,
    chatConnectionStatus,
    dispatch,
  ]);

  /** Whether the server has taken the message: it refuses those too soon. */
  const sendMessage = useCallback(async (text: string): Promise<boolean> => {
    const socket = getChatSocket();
    if (!socket.connected) return false;
    try {
      const { ok } = await socket
        .timeout(ANSWER_TIMEOUT_MS)
        .emitWithAck('chat:send_message', { text });
      return ok;
    } catch {
      return false;
    }
  }, []);

  const deleteMessage = useCallback((messageId: string) => {
    const socket = getChatSocket();
    if (!socket.connected) return;

    socket.emit('chat:delete_message', { messageId });
  }, []);

  const markAsRead = useCallback(
    (messageId: string, type: 'chat' | 'system') => {
      if (!lakeId) return;

      const socket = getChatSocket();
      if (!socket.connected) return;

      socket.emit('chat:mark_read', { lakeId, messageId, type });
      dispatch(setReadPointer({ type, messageId }));
    },
    [lakeId, dispatch],
  );

  return { sendMessage, deleteMessage, markAsRead };
}
