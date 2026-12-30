# Fishoria – Online Server

What players share in real time: the chat and the catches at a lake, friends and private messages, one time and weather for all. NestJS 11 and Socket.IO.

The game works without it: only these things are missing.

## Tech Stack

| Category       | Technology                                                                             |
| :------------- | :------------------------------------------------------------------------------------- |
| **Framework**  | [NestJS 11](https://nestjs.com/), [Socket.IO](https://socket.io/)                      |
| **Database**   | PostgreSQL through [Prisma 7](https://www.prisma.io/), the same as the API has         |
| **Redis**      | [Upstash](https://upstash.com/): the chat, bans                                        |
| **Validation** | [Zod 4](https://zod.dev/) with [nestjs-zod](https://github.com/BenLorantfy/nestjs-zod) |

## Getting Started

```bash
yarn install
cp .env.example .env
yarn prisma:generate
yarn dev
```

The server listens on `localhost:5001`.

| Variable                                             | Description                                    |
| :--------------------------------------------------- | :--------------------------------------------- |
| `PORT`                                               | `5001`                                         |
| `CLIENT_URL`, `API_URL`                              | The client (the allowed origin) and the API    |
| `DATABASE_URL`, `POOLER_DATABASE_URL`                | The database of the API                        |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | The Redis of the API                           |
| `JWT_SECRET`                                         | The same as in the API, which gives the tokens |

They are checked on start. The tables are changed only by the migrations of `server`; `prisma/schema.prisma` here must be the same as there.

## Scripts

`yarn dev`, `build`, `start:prod`, `test`, `lint`, `lint:fix`, `format`, `prisma:generate`, `prisma:studio`, `knip`.

## Signing In

A socket is checked once, when it connects: the token comes from the cookie of the session, and a banned player is refused. Events then trust `socket.data.user`. After the session is refreshed, the client connects again.

- `/chat` needs a signed-in player.
- `/game` is open to all, but its commands need the `MODERATOR` role.
- `/status` is open to all.

## Events

"In" comes from the client, "Out" goes to it.

### `/chat`: a lake

| Event                  | Type | Payload                                                      | Description                                          |
| :--------------------- | :--- | :----------------------------------------------------------- | :--------------------------------------------------- |
| `chat:join`            | In   | `{ lakeId }`                                                 | Come to a lake; the previous one is left             |
| `chat:leave`           | In   | –                                                            | Leave the lake                                       |
| `chat:send_message`    | In   | `{ text }`                                                   | Up to 100 symbols, one in 2 s. Answers with `{ ok }` |
| `chat:delete_message`  | In   | `{ messageId }`                                              | A message of their own; a moderator deletes any      |
| `chat:catch_event`     | In   | `{ fishId?, speciesName, weight, lakeId, lakeName, method }` | Tell the lake about a catch, one in 5 s              |
| `chat:mark_read`       | In   | `{ lakeId, messageId, type }`                                | Read up to here; `type` is `chat` or `system`        |
| `chat:history`         | Out  | the last 50 messages and catches, `readPointers`             | After joining                                        |
| `chat:message`         | Out  | a message                                                    | To the lake                                          |
| `chat:message_deleted` | Out  | `{ messageId }`                                              | To the lake                                          |
| `chat:event`           | Out  | a catch                                                      | To the lake                                          |
| `chat:user_joined`     | Out  | `{ user, lakeId, timestamp }`                                | To the lake                                          |
| `chat:room_state`      | Out  | who is at the lake, and how many                             | To the lake, when it changes                         |
| `chat:all_lakes_stats` | Out  | how many players are at every lake                           | To everyone                                          |
| `chat:error`           | Out  | `{ message }`                                                | What went wrong                                      |

### `/chat`: friends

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

### `/game`

| Event                    | Type | Payload                                                  | Description                                             |
| :----------------------- | :--- | :------------------------------------------------------- | :------------------------------------------------------ |
| `game:world`             | Out  | the time of the server, and what moderators have changed | On connecting and after every change                    |
| `game:admin:set_time`    | In   | `{ hour }`: 0–23 or `null`                               | Set the hour for all; `null` brings the usual time back |
| `game:admin:set_weather` | In   | `{ weather }`                                            | `clear`, `cloudy` or `rain`, for all                    |

### `/status`

| Event           | Type | Payload                                  | Description                       |
| :-------------- | :--- | :--------------------------------------- | :-------------------------------- |
| `server:status` | Out  | `{ status, message, uptime, timestamp }` | On connecting and when it changes |

There is also `GET /status`: the client wakes a sleeping server with it.

## Structure

```
src/
├── auth/      # Checking the token on connecting, guards
├── chat/      # The chat of the lakes, who is where
├── friends/   # Messages between friends, notices
├── game/      # The common time and weather
├── status/    # The state of the server
└── common/    # Prisma, Redis, settings, errors
```

## License

The source code is available under the [PolyForm Noncommercial License 1.0.0](../LICENSE.md): you may read, change and share it for any noncommercial purpose. Commercial use needs a separate license: <atmosphoria.software@gmail.com>.

The art, the sounds and the name "Fishoria" are not covered by this license. See [NOTICE.md](../NOTICE.md) for details.
