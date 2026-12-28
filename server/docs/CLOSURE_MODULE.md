# 🚧 Fishoria API: Closure Module

Closes the game to players for technical works. Moderators play as usual.

## 🚀 How It Works

- The state is in **Redis** (`game:closure:<NODE_ENV>`), not in the database: the database may be what is worked on. A local server has a key of its own, so it never closes the real game, even with the same Redis.
- Every copy of the server asks Redis at most once in 5 seconds. Without Redis it goes on with what it last knew.
- `ClosureGuard` is global. While the game is closed it answers a player with `503 GAME_CLOSED`. A request without a valid token goes on: its route answers `401`, and the client refreshes the token first.
- What must work at any time is marked with `@OpenWhenClosed()`: sign-in, the panel, the scheduled jobs, the unsubscribe link. The newsletter waits until the game is open.
- The game opens **only by hand**. `endsAt` is a promise to the players and changes nothing by itself.

## 🎮 In the Client

- `ClosureWatch` asks `GET /closure` once a minute. It warns the player when the closing is planned and once more in the last two minutes, then leads to `/maintenance`.
- `GAME_CLOSED` in answer to any request leads there at once.
- `/maintenance` asks every 30 seconds and opens the game by itself.

## 📡 Endpoints

| Method | Path       | Description                                         | Access |
| :----- | :--------- | :-------------------------------------------------- | :----- |
| `GET`  | `/closure` | `{ closure }`: the works, or `null` when it is open | Public |

The ones that change the state are in [ADMIN_MODULE.md](ADMIN_MODULE.md).

## 📦 CloseGameDto

- `startsInMinutes?`: without it, as planned, or now. On a closed game it changes nothing.
- `lastsMinutes?`: 0 means that the players are not told. Without it the promise stays as it was.
- `messageUk?`, `messageEn?`: up to 300 characters instead of the usual text.
