# Fishoria Online Server (Socket.IO)

Real-time WebSocket server for **Fishoria**. Handles live chat, game events, and server status tracking with cross-service synchronization.

---

## Features

- **Live Multi-room Chat** – Isolated chat rooms for each lake with message persistence (last 50 messages) via Redis.
- **Real-time Game Events** – Instant broadcasting of fish catches and other player activities across the lake.
- **Global Game Sync** – Synchronizes virtual game time and weather across all connected clients via Redis state caching.
- **Advanced Security** – JWT-based socket authentication, identity verification, Role-based Access Control (RBAC), and real-time ban checks using the shared Redis ban cache.
- **Performance Optimized** – Built on Socket.io with Redis-backed state management for low-latency interactions.

---

## Tech Stack

| Category       | Technology                                                                     |
| :------------- | :----------------------------------------------------------------------------- |
| **Framework**  | [NestJS 11](https://nestjs.com/)                                               |
| **Real-time**  | [Socket.io](https://socket.io/)                                                |
| **ORM**        | [Prisma 7](https://www.prisma.io/)                                             |
| **Database**   | [PostgreSQL (Supabase)](https://supabase.com/)                                 |
| **Caching**    | [Redis (Upstash)](https://upstash.com/)                                        |
| **Validation** | [Zod 4](https://zod.dev/) & [nestjs-zod](https://github.com/risen7/nestjs-zod) |
| **Auth**       | [@nestjs/jwt](https://github.com/nestjs/jwt) – JWT                             |
| **Language**   | TypeScript 5                                                                   |

---

## Getting Started

### 1. Installation

```bash
cd online_server
yarn install
```

### 2. Environment Variables

```bash
cp .env.example .env
```

| Variable       | Description                        |
| :------------- | :--------------------------------- |
| `PORT`         | Server port (default: `5001`)      |
| `CLIENT_URL`   | Allowed CORS origin                |
| `DATABASE_URL` | Main PostgreSQL connection         |
| `REDIS_URL`    | Redis connection string            |
| `JWT_SECRET`   | Shared secret for token validation |

### 3. Database Setup

```bash
# Generate Prisma client based on shared schema
yarn prisma:generate
```

### 4. Run Development

```bash
yarn dev
```

The server will be available at `ws://localhost:5001`.

---

## Socket Events Reference

### Namespace: `/chat`

| Event               | Type | Payload                   | Description                      |
| :------------------ | :--- | :------------------------ | :------------------------------- |
| `chat:join`         | In   | `JoinDto`                 | Join a lake room (requires JWT)  |
| `chat:send_message` | In   | `SendMessageDto`          | Send message to current lake     |
| `chat:history`      | Out  | `IChatMessage[]`          | Last 50 messages (on join)       |
| `chat:message`      | Out  | `IChatMessage`            | New message broadcast            |
| `chat:room_state`   | Out  | `{ onlineCount: number }` | Online users in the current lake |

Between friends, in the same namespace:

| Event                 | Type | Payload              | Description                                                |
| :-------------------- | :--- | :------------------- | :--------------------------------------------------------- |
| `chat:friends_online` | In   | –                    | Answers with the friends in the game and their lakes       |
| `dm:history`          | In   | `{ friendId }`       | Answers with the last 100 messages with a friend           |
| `dm:send`             | In   | `{ friendId, text }` | Send a message, up to 300 symbols. Answers with `{ ok }`   |
| `dm:unread`           | In   | –                    | Answers with the numbers of unread messages by friends     |
| `dm:read`             | Both | `{ friendId }`       | The messages of a friend are read; also told to other tabs |
| `dm:seen`             | Out  | `{ friendId, ids }`  | The friend has read these messages of the player           |
| `dm:message`          | Out  | `DirectMessage`      | A new message, to both friends                             |
| `friends:notify`      | In   | `{ friendId }`       | The API has changed something between the two players      |
| `friends:changed`     | Out  | –                    | Ask the API for the lists of friends again                 |

### Namespace: `/status`

| Event           | Type | Description                        |
| :-------------- | :--- | :--------------------------------- |
| `status:check`  | In   | Request current server boot status |
| `status:update` | Out  | Broadcast of boot phase changes    |

### Namespace: `/game`

| Event | Type | Payload | Description |
| :----------------------- | :--- | :------------------ | :-------------------------------------------------- | --------- | ------------------------------------------------- |
| `game:world` | Out | `IWorldChange`, now | What moderators have changed in the time and weather |
| `game:admin:set_time` | In | `{ hour: number }` | Set global game time (requires ADMIN/MODERATOR JWT) |
| `game:admin:set_weather` | In | `{ weather: 'clear' | 'cloudy'                                            | 'rain' }` | Set global weather (requires ADMIN/MODERATOR JWT) |

---

## Architecture

```
src/
├── auth/           # JWT Validation, WsAuthGuard & WsRolesGuard
├── chat/           # Room logic, messaging & Redis history
├── friends/        # Messages between friends and notices about requests
├── game/           # Global game state sync (time & weather)
├── status/         # Boot phase tracking & status gateway
├── common/         # Redis & Prisma shared services
└── main.ts         # Server entry point with status triggers
```

### Authorization Flow

1. Client connects to `/chat`.
2. Client emits `chat:join` with a JWT `token`.
3. `WsAuthGuard` verifies the token and checks the **Redis Ban Cache**.
4. If valid, the user is joined to the lake room and receives chat history.

---

## License

The source code is available under the [PolyForm Noncommercial License 1.0.0](../LICENSE.md): you may read, change and share it for any noncommercial purpose. Commercial use needs a separate license: <atmosphoria.software@gmail.com>.

The art, the sounds and the name "Fishoria" are not covered by this license. See [NOTICE.md](../NOTICE.md) for details.
