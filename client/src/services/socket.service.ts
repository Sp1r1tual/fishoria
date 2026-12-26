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
  timeout: 60000,
};

/** One namespace of the online server. Its socket is made when first needed. */
class Channel {
  private readonly name: string;
  private socket: Socket | null = null;

  constructor(name: string) {
    this.name = name;
  }

  get(): Socket {
    this.socket ??= io(`${ONLINE_SERVER_URL}/${this.name}`, OPTIONS);
    return this.socket;
  }

  connect(token?: string): void {
    const socket = this.get();
    socket.auth = token ? { token } : {};
    if (!socket.connected) socket.connect();
  }

  /** Nothing to do when the socket was never needed. */
  disconnect(): void {
    this.socket?.disconnect();
  }

  reconnect(): void {
    this.socket?.connect();
  }
}

const status = new Channel('status');
const chat = new Channel('chat');
const game = new Channel('game');
const channels = [status, chat, game];

export const getStatusSocket = (): Socket => status.get();
export const getChatSocket = (): Socket => chat.get();
export const getGameSocket = (): Socket => game.get();

export const connectStatus = (): void => status.connect();
export const connectChat = (token?: string): void => chat.connect(token);
export const connectGame = (token?: string): void => game.connect(token);

export const disconnectStatus = (): void => status.disconnect();
export const disconnectChat = (): void => chat.disconnect();
export const disconnectGame = (): void => game.disconnect();

export const disconnectAll = (): void =>
  channels.forEach((channel) => channel.disconnect());

/**
 * Connects the sockets again so the online server sees the current auth
 * cookie. Only needed after the server rejected a socket at connect time:
 * a connected socket stays authenticated however old its token gets.
 *
 * All namespaces share one engine.io connection, and the server reads cookies
 * from that connection's first request only. Reconnecting a single namespace
 * reuses the old connection and its expired cookie, so drop every socket
 * (which closes the shared connection) and connect them again.
 */
export function reconnectSocketsWithFreshAuth(): void {
  disconnectAll();
  channels.forEach((channel) => channel.reconnect());
}
