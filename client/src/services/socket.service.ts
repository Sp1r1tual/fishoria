import { io, type Socket } from 'socket.io-client';

const ONLINE_SERVER_URL =
  import.meta.env.VITE_ONLINE_SERVER_URL ?? 'http://localhost:5001';

const OPTIONS = {
  autoConnect: false,
  withCredentials: true,
  transports: ['polling', 'websocket'],
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 2000,
  reconnectionDelayMax: 10000,
  // The host holds the first request until the server wakes up: about 35 s.
  timeout: 60000,
};

const sockets = new Map<string, Socket>();
/** The last try has failed, and socket.io waits before the next one. */
let isPaused = false;

const getSocket = (name: string): Socket => {
  const known = sockets.get(name);
  if (known) return known;

  const socket = io(`${ONLINE_SERVER_URL}/${name}`, OPTIONS);
  sockets.set(name, socket);
  socket.io.on('error', () => (isPaused = true));
  socket.io.on('close', () => (isPaused = true));
  socket.io.on('reconnect_attempt', () => (isPaused = false));
  socket.io.on('open', () => (isPaused = false));
  return socket;
};

export const getChatSocket = (): Socket => getSocket('chat');
export const getGameSocket = (): Socket => getSocket('game');

export function connectAll(): void {
  isPaused = false;
  [getChatSocket(), getGameSocket()].forEach((socket) => socket.connect());
}

export const disconnectAll = (): void =>
  sockets.forEach((socket) => socket.disconnect());

/**
 * Drops every socket and connects them again, with the current auth cookie.
 *
 * All namespaces share one engine.io connection, and the server reads cookies
 * from that connection's first request only. Reconnecting a single namespace
 * reuses the old connection and its expired cookie.
 */
export function reconnectAll(): void {
  disconnectAll();
  connectAll();
}

/**
 * Tries again at once instead of waiting for the next turn. A try that is
 * still going on is left alone: the server may be waking up for it. Returns
 * whether there is something to wait for.
 */
export function retryNow(): boolean {
  const chat = getChatSocket();
  if (chat.connected) return false;
  if (isPaused || !chat.active) reconnectAll();
  return true;
}
