# Fishoria – A Fishing Simulator in Your Browser

A fishing game for the browser, on a computer or a phone: lakes drawn with WebGL, fish with habits of their own, and a fight that the tackle may not survive. In Ukrainian and English.

<p align="center">
  <img src="https://ysmdydtvfgtffymgillf.supabase.co/storage/v1/object/sign/Game/marketing/fishoria_collage.png?token=eyJraWQiOiJzdG9yYWdlLXVybC1zaWduaW5nLWtleV8zYWEzNmIwMC1mZDM5LTRjNzYtOGY4NC1jOTk0NWE1OGJjYjYiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJHYW1lL21hcmtldGluZy9maXNob3JpYV9jb2xsYWdlLnBuZyIsImlhdCI6MTc3NzQ1Mzc4NSwiZXhwIjo0ODk5NTE3Nzg1fQ.CuE7diecGr4zCkOVmHzMv3Qd7z9QBcgG2Uola_5ptxU" alt="Fishoria" />
</p>

## The Game

- **Six waters, 36 species.** From the Forest Lake to the Black Sea. The next one opens at its level.
- **Three ways to fish.** Float, feeder and spinning: each has its own bite, tackle and feel.
- **Fish with habits.** Depth, bait, groundbait, weather and the time of day decide who comes. A lure must be led the way the predator likes.
- **A real fight.** The strength of a fish grows with its weight. The line, the rod and the reel wear out and break.
- **A living lake.** Day and night, rain and mist, birds, fireflies, falling stars, and sounds that follow them.
- **Progress.** Levels, quests, achievements, daily rewards, a trophy room, a fish guide, a shop and gear to repair.
- **Together.** A chat and news of catches at every lake, one time and weather for all, friends, private messages, comparing trophies. All of it can be turned off to play alone.
- **Rudi.** A guide who shows beginners around.

## How It Is Built

| Folder                             | What it is                                                   | Address          |
| :--------------------------------- | :----------------------------------------------------------- | :--------------- |
| [`client`](./client)               | The game and the website: React 19, Vite 8, PixiJS 8         | `localhost:5173` |
| [`server`](./server)               | The API: NestJS 11, Prisma 7, PostgreSQL, Redis              | `localhost:5000` |
| [`online_server`](./online_server) | Chat, friends, common time and weather: NestJS 11, Socket.IO | `localhost:5001` |

Each part has its own `package.json`, `node_modules` and `.env`. Both servers use one database, and their `schema.prisma` is the same. Everything is in TypeScript.

## Getting Started

You need **Node.js 22.12+**, **Yarn**, a **PostgreSQL** database and an **Upstash Redis** one. The free plans of [Supabase](https://supabase.com/) and [Upstash](https://upstash.com/) are enough.

### 1. Install

```bash
git clone https://github.com/Sp1r1tual/fishoria.git
cd fishoria

yarn install
yarn --cwd client install
yarn --cwd server install
yarn --cwd online_server install
```

### 2. Configure

Copy `.env.example` to `.env` in `client`, `server` and `online_server`, and fill it in. The README of each part tells what is needed. `DATABASE_URL`, `JWT_SECRET` and the Redis keys must be the same in both servers.

### 3. Prepare the database

```bash
cd server
yarn prisma migrate deploy
yarn prisma:generate
yarn prisma:seed

cd ../online_server
yarn prisma:generate
```

> The seed writes news, quests and achievements. Run it, `prisma:migrate` and `prisma:push` only on a database of your own.

### 4. Run

```bash
yarn dev
```

starts all three parts at once.

## Scripts

In the root:

| Command                   | Description                                 |
| :------------------------ | :------------------------------------------ |
| `yarn dev`                | Run the client and both servers             |
| `yarn translations:check` | Find missing and unused texts of the client |

In every part: `dev`, `build`, `test`, `lint`, `lint:fix`, `format`, `knip` (unused code). The rest is in the README of the part.

Before a commit, Husky and lint-staged run ESLint and Prettier on the changed files. On a push to `main` and in pull requests, [GitHub Actions](./.github/workflows/checks.yml) check the types, the code and the tests.

## Documentation

| Document                                                               | About                                         |
| :--------------------------------------------------------------------- | :-------------------------------------------- |
| [Client](./client/README.md)                                           | The structure of the game, its state, scripts |
| [A new lake](./client/docs/NEW_LAKE.md)                                | What to add for one more water                |
| [Terminal commands](./client/docs/CLIENT_IN_GAME_TERMINAL_COMMANDS.md) | The debug terminal of moderators              |
| [Server](./server/README.md) and [its modules](./server/docs/)         | The API, the rules, the database              |
| [Online server](./online_server/README.md)                             | Socket events                                 |
| [Contributing](./CONTRIBUTING.md)                                      | Before you send a change                      |

## License

Copyright 2026 [Andrii Zub](https://github.com/Sp1r1tual), Atmosphoria Software.

The source code is available under the [PolyForm Noncommercial License 1.0.0](./LICENSE.md): you may read, change and share it for any noncommercial purpose. Commercial use needs a separate license: <atmosphoria.software@gmail.com>.

The art, the sounds and the name "Fishoria" are not covered by this license. See [NOTICE.md](./NOTICE.md) for details and [CONTRIBUTING.md](./CONTRIBUTING.md) before you send a change.
