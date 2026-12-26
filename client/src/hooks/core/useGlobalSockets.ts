import { useEffect } from 'react';
import { useLocation } from 'react-router';

import type { IWorld } from '@/common/types';

import { TimeManager } from '@/game/managers/TimeManager';

import { useAppDispatch, useAppSelector } from '@/hooks/core/useAppStore';
import {
  clearChat,
  setConnectionStatus,
  setLakesOnlineStats,
} from '@/store/slices/onlineSlice';
import { addToast } from '@/store/slices/uiSlice';

import i18n from '@/i18n';

import { refreshToken } from '@/http/interceptors/auth.interceptor';
import { OnlineService } from '@/services/online.service';

import {
  connectAll,
  disconnectAll,
  getChatSocket,
  getGameSocket,
  reconnectAll,
  retryNow,
} from '@/services/socket.service';
import { isPublicRoute } from '@/common/constants/routes';

/** Requests that keep the server from falling asleep. */
const KEEP_AWAKE_MS = 10 * 60 * 1000;
const AUTH_CHECK_MS = 30_000;
const AUTH_RESERVE_MS = 30_000;
const AUTH_RETRY_MS = 30_000;
const SAME_TOAST_MS = 2000;

const AUTH_ERRORS = [
  'error.socket.auth_error',
  'Unauthorized',
  'Invalid token',
  'Token expired',
];

const TOASTS: Record<string, string> = {
  'Internal server error': 'error.socket.connection_error',
  'Forbidden resource': 'error.socket.forbidden',
  'Bad Request': 'error.socket.bad_request',
  'Limit reached': 'error.socket.limit_reached',
};

const getToastKey = (message: string): string => {
  if (message in TOASTS) return TOASTS[message];
  if (AUTH_ERRORS.includes(message)) return 'error.socket.auth_error';
  if (/Throttler|Many Requests/.test(message)) {
    return 'error.socket.limit_reached';
  }
  return message.includes(' ') ? 'errors.unknown' : message;
};

/**
 * Holds the connection to the online server. The game does not wait for it:
 * the server may sleep, and fishing goes on without the chat meanwhile.
 */
export function useGlobalSockets() {
  const dispatch = useAppDispatch();
  const { pathname } = useLocation();
  const onlineMode = useAppSelector((s) => s.settings.onlineMode);
  const isAuthenticated = useAppSelector((s) => s.auth.isAuthenticated);

  const isWanted =
    !!onlineMode &&
    isAuthenticated &&
    !isPublicRoute(pathname) &&
    localStorage.getItem('hasSession') === 'true';

  useEffect(() => {
    if (!isWanted) return;

    const chat = getChatSocket();
    const game = getGameSocket();
    let lastAuthRetry = 0;
    const toastTimes: Record<string, number> = {};

    const showToast = (key: string) => {
      const now = Date.now();
      if (now - (toastTimes[key] ?? 0) < SAME_TOAST_MS) return;
      toastTimes[key] = now;
      dispatch(addToast({ type: 'error', message: i18n.t(key) }));
    };

    // The server checks the token once, when a socket connects. When it is
    // rejected (expired cookie), refresh the session and reconnect. At most
    // one try per 30s, so a cookie the server keeps rejecting does not turn
    // into a refresh loop.
    const recoverAuth = async (): Promise<boolean> => {
      if (Date.now() - lastAuthRetry < AUTH_RETRY_MS) return false;
      lastAuthRetry = Date.now();
      try {
        await refreshToken();
        reconnectAll();
        return true;
      } catch (error) {
        console.error('[Online] Token refresh failed:', error);
        return false;
      }
    };

    const onConnect = () => dispatch(setConnectionStatus('online'));

    const onDisconnect = (reason: string) => {
      dispatch(setConnectionStatus('connecting'));
      // After this one socket.io does not come back by itself.
      if (reason === 'io server disconnect') reconnectAll();
    };

    const onConnectError = async (error: Error) => {
      // No answer yet: socket.io goes on trying.
      if (chat.active) return;

      console.warn('[Online] The server has refused:', error.message);
      if (AUTH_ERRORS.includes(error.message) && (await recoverAuth())) return;
      dispatch(setConnectionStatus('error'));
    };

    // Something in a request was wrong; the connection itself is fine.
    const onException = async (error: { message?: string; error?: string }) => {
      console.warn('[Online] Socket exception:', error);
      const message = error?.message || error?.error || 'unknown';
      if (AUTH_ERRORS.includes(message) && (await recoverAuth())) return;
      showToast(getToastKey(message));
    };

    const onStats = (stats: Record<string, number>) =>
      dispatch(setLakesOnlineStats(stats));
    const onWorld = (world: IWorld) => TimeManager.setWorld(world);

    chat.on('connect', onConnect);
    chat.on('disconnect', onDisconnect);
    chat.on('connect_error', onConnectError);
    chat.on('chat:all_lakes_stats', onStats);
    chat.on('exception', onException);
    chat.on('chat:error', onException);
    game.on('game:world', onWorld);
    game.on('exception', onException);

    const handleReturn = () => {
      if (document.visibilityState === 'visible' && retryNow()) {
        dispatch(setConnectionStatus('connecting'));
      }
    };
    document.addEventListener('visibilitychange', handleReturn);
    window.addEventListener('online', handleReturn);

    const wakeTimer = setInterval(OnlineService.wake, KEEP_AWAKE_MS);
    const authTimer = setInterval(() => {
      const expiresAt = Number(localStorage.getItem('authExpiry'));
      if (!expiresAt || Date.now() < expiresAt - AUTH_RESERVE_MS) return;
      refreshToken().catch((error) =>
        console.warn('[Online] Proactive refresh failed', error),
      );
    }, AUTH_CHECK_MS);

    dispatch(setConnectionStatus('connecting'));
    connectAll();

    return () => {
      chat.off('connect', onConnect);
      chat.off('disconnect', onDisconnect);
      chat.off('connect_error', onConnectError);
      chat.off('chat:all_lakes_stats', onStats);
      chat.off('exception', onException);
      chat.off('chat:error', onException);
      game.off('game:world', onWorld);
      game.off('exception', onException);

      document.removeEventListener('visibilitychange', handleReturn);
      window.removeEventListener('online', handleReturn);
      clearInterval(wakeTimer);
      clearInterval(authTimer);

      disconnectAll();
      dispatch(setConnectionStatus('offline'));
      dispatch(clearChat());
    };
  }, [dispatch, isWanted]);
}
