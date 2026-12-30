# Fishoria – API Server

The API of the game: accounts, players, catches, the shop, quests, friends, letters. NestJS 11, Prisma 7, PostgreSQL.

![Admin Dashboard](https://ysmdydtvfgtffymgillf.supabase.co/storage/v1/object/sign/Game/marketing/admin_dashboard.png?token=eyJraWQiOiJzdG9yYWdlLXVybC1zaWduaW5nLWtleV8zYWEzNmIwMC1mZDM5LTRjNzYtOGY4NC1jOTk0NWE1OGJjYjYiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJHYW1lL21hcmtldGluZy9hZG1pbl9kYXNoYm9hcmQucG5nIiwiaWF0IjoxNzc3MDY4NjQ4LCJleHAiOjQ4OTkxMzI2NDh9.gaquxpyxEoCTHpWaFACzdsihhNMzYA3c2B8MJY9PzCc)

## What It Does

- **Accounts** – email with activation, Google, password reset; short sessions in `httpOnly` cookies with rotated refresh tokens
- **Players** – profile, level, starter kit, daily rewards, avatars in Supabase Storage
- **Catches** – the client tells what was caught, and the server checks that it could be
- **Gear and shop** – equipping, wear, repair, buying, selling the catch
- **Quests, achievements, news** – in Ukrainian and English
- **Friends** – requests, blocking, search, comparing catches
- **Letters** – the account, news by consent, reminders; tasks on schedule
- **Moderators' panel** at `/admin` – numbers, players, bans, closing the game for works, these documents

The description of the API (Swagger) is at `/docs`.

## Tech Stack

| Category       | Technology                                                                                |
| :------------- | :---------------------------------------------------------------------------------------- |
| **Framework**  | [NestJS 11](https://nestjs.com/)                                                          |
| **Database**   | [PostgreSQL (Supabase)](https://supabase.com/) through [Prisma 7](https://www.prisma.io/) |
| **Redis**      | [Upstash](https://upstash.com/): bans, strict limits, caches, the pace of catches         |
| **Files**      | Supabase Storage: avatars                                                                 |
| **Validation** | [Zod 4](https://zod.dev/) with [nestjs-zod](https://github.com/BenLorantfy/nestjs-zod)    |
| **Sign-in**    | [Passport](https://www.passportjs.org/): JWT, Google, email                               |
| **Mail**       | [Nodemailer](https://nodemailer.com/) through Gmail                                       |
| **Hosting**    | [Vercel](https://vercel.com/), with its schedules                                         |

## Getting Started

```bash
yarn install
cp .env.example .env
yarn prisma migrate deploy
yarn prisma:generate
yarn prisma:seed
yarn dev
```

The API listens on `http://localhost:5000`.

> The seed writes news, quests and achievements. Run it, `prisma:migrate` and `prisma:push` only on a database of your own.

| Group        | Variables                                                                                                                     |
| :----------- | :---------------------------------------------------------------------------------------------------------------------------- |
| **Server**   | `PORT`, `NODE_ENV`                                                                                                            |
| **URLs**     | `API_URL`, `CLIENT_URL`, `COOKIE_DOMAIN` (optional)                                                                           |
| **Database** | `DATABASE_URL`, `POOLER_DATABASE_URL`                                                                                         |
| **Storage**  | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (optional: own avatars do not work without them)                                  |
| **Redis**    | `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`                                                                          |
| **Google**   | `GOOGLE_CLIENT_ID`, `GOOGLE_SECRET`, `GOOGLE_CALLBACK_URL`                                                                    |
| **JWT**      | `JWT_SECRET`, `JWT_ACCESS_TOKEN_EXPIRATION`, `JWT_REFRESH_TOKEN_EXPIRATION`, `JWT_RESET_SECRET`, `JWT_RESET_TOKEN_EXPIRATION` |
| **Mail**     | `SMTP_USER`, `SMTP_PASSWORD`                                                                                                  |
| **Schedule** | `CRON_SECRET` (optional: the tasks do not run without it)                                                                     |

They are checked on start: without a required one the server does not run.

## Scripts

| Command                                 | Description                                  |
| :-------------------------------------- | :------------------------------------------- |
| `yarn dev`                              | Watch mode                                   |
| `yarn build` / `start:prod`             | Lint, types and the build / run it           |
| `yarn test` / `test:watch` / `test:cov` | Tests (Jest)                                 |
| `yarn lint` / `lint:fix`                | ESLint                                       |
| `yarn format`                           | Prettier                                     |
| `yarn knip`                             | Unused code and dependencies                 |
| `yarn prisma:generate`                  | Generate the Prisma client                   |
| `yarn prisma:migrate`                   | Create and apply a migration in development  |
| `yarn prisma:push`                      | Bring the schema to the database without one |
| `yarn prisma:seed`                      | Write news, quests and achievements          |
| `yarn prisma:studio`                    | Look into the database                       |

After a change of `prisma/schema.prisma` copy it to `online_server` and generate the client in both.

## Architecture

Each game feature is encapsulated in its own NestJS module following a consistent pattern:

```
module/
├── module.module.ts       # Module definition & DI registration
├── module.controller.ts   # HTTP endpoints (thin layer)
├── module.service.ts      # Business logic
├── entities/              # Database operations (Prisma queries)
└── dto/                   # Request/response schemas (Zod)
```

### Transactions

All that changes money, gear or progress uses **row-level locking** (`SELECT ... FOR UPDATE`) within Prisma `$transaction` blocks. This prevents:

- Duplicate rewards from concurrent requests
- Race conditions during purchases/sales
- Gear spoiled by repairing and deleting at once

### The Way of a Request

```
CsrfMiddleware → CsrfGuard → ThrottlerGuard → ClosureGuard → JwtAuthGuard → RolesGuard → Controller
```

1. **CsrfMiddleware** – gives the `XSRF-TOKEN` cookie
2. **CsrfGuard** – compares it with the `x-xsrf-token` header; not for reading, `Bearer` tokens and public routes
3. **ThrottlerGuard** – 100 requests a minute, 3–10 for sign-in and letters. The strict limits are counted in Redis, together for all copies of the server
4. **ClosureGuard** – refuses players while the game is closed for works
5. **JwtAuthGuard** – the token from the cookie or the header, and the ban
6. **RolesGuard** – where `@Roles()` asks for `MODERATOR`

## Documentation

Detailed module documentation is in `docs/` and in the moderators' panel:

| Document                                                  | Description                       |
| :-------------------------------------------------------- | :-------------------------------- |
| [AUTH_MODULE.md](docs/AUTH_MODULE.md)                     | Authentication & authorization    |
| [ADMIN_MODULE.md](docs/ADMIN_MODULE.md)                   | Admin dashboard & moderation      |
| [CLOSURE_MODULE.md](docs/CLOSURE_MODULE.md)               | Closing the game for works        |
| [FRIENDS_MODULE.md](docs/FRIENDS_MODULE.md)               | Friends, blocking, search         |
| [PLAYER_MODULE.md](docs/PLAYER_MODULE.md)                 | Player profiles & progression     |
| [GAME_MODULE.md](docs/GAME_MODULE.md)                     | Fishing mechanics & transactions  |
| [INVENTORY_MODULE.md](docs/INVENTORY_MODULE.md)           | Equipment & consumable management |
| [SHOP_MODULE.md](docs/SHOP_MODULE.md)                     | In-game economy                   |
| [QUEST_MODULE.md](docs/QUEST_MODULE.md)                   | Quest system & rewards            |
| [ACHIEVEMENTS_MODULE.md](docs/ACHIEVEMENTS_MODULE.md)     | Achievement system                |
| [NEWS_MODULE.md](docs/NEWS_MODULE.md)                     | News & announcements              |
| [MAIL_MODULE.md](docs/MAIL_MODULE.md)                     | Letters                           |
| [SCHEDULED_TASKS.md](docs/SCHEDULED_TASKS.md)             | Newsletter and other daily tasks  |
| [LOCALIZATION.md](docs/LOCALIZATION.md)                   | i18n system                       |
| [COMMON_INFRASTRUCTURE.md](docs/COMMON_INFRASTRUCTURE.md) | Shared services & configs         |
| [DATABASE_ARCHITECTURE.md](docs/DATABASE_ARCHITECTURE.md) | Database design & models          |

---

## License

The source code is available under the [PolyForm Noncommercial License 1.0.0](../LICENSE.md): you may read, change and share it for any noncommercial purpose. Commercial use needs a separate license: <atmosphoria.software@gmail.com>.

The art, the sounds and the name "Fishoria" are not covered by this license. See [NOTICE.md](../NOTICE.md) for details.
