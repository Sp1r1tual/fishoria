import type { IncomingMessage } from 'http';
import type { GatewayMetadata } from '@nestjs/websockets';

const trimSlash = (url: string) => url.replace(/\/+$/, '');

/** Read lazily: env is loaded by ConfigModule after decorators run. */
const getAllowedOrigins = (): string[] =>
  [process.env['CLIENT_URL'] ?? 'http://localhost:5173', process.env['API_URL']]
    .filter((url): url is string => !!url)
    .map(trimSlash);

/**
 * Requests without an Origin header do not come from a browser page, so they
 * cannot ride on a victim's cookies. Any page that does send one must be ours.
 */
export const isAllowedOrigin = (origin: string | undefined): boolean =>
  !origin || getAllowedOrigins().includes(trimSlash(origin));

/**
 * Shared by every gateway: all namespaces run on one socket.io server, and it
 * is created with the options of whichever gateway Nest sets up first.
 */
export const WS_GATEWAY_OPTIONS: GatewayMetadata = {
  // CORS only covers HTTP long-polling.
  cors: {
    origin: (
      origin: string | undefined,
      callback: (err: Error | null, allow?: boolean) => void,
    ) => callback(null, isAllowedOrigin(origin)),
    credentials: true,
  },
  // The WebSocket transport skips CORS entirely, so check Origin on the
  // handshake itself. Auth is cookie-based: without this any site could
  // open a socket as the visiting player.
  allowRequest: (
    req: IncomingMessage,
    callback: (err: string | null | undefined, success: boolean) => void,
  ) => {
    callback(null, isAllowedOrigin(req.headers.origin));
  },
  pingTimeout: 60000,
  pingInterval: 25000,
};
