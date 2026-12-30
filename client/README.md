# Fishoria – Client

The game and its website: a scene on PixiJS 8 inside a React 19 application.

## Tech Stack

| Category        | Technology                                                      |
| :-------------- | :-------------------------------------------------------------- |
| **UI**          | [React 19](https://react.dev/) with React Compiler, CSS Modules |
| **Bundler**     | [Vite 8](https://vite.dev/) with Rolldown                       |
| **Rendering**   | [PixiJS 8](https://pixijs.com/) and shaders of our own          |
| **State**       | [Redux Toolkit](https://redux-toolkit.js.org/)                  |
| **Server data** | [TanStack Query 5](https://tanstack.com/query), axios           |
| **Routing**     | [React Router 7](https://reactrouter.com/)                      |
| **Real-time**   | [Socket.IO client](https://socket.io/)                          |
| **Texts**       | [i18next](https://www.i18next.com/): `public/locales/{uk,en}`   |
| **Forms, news** | [React Hook Form](https://react-hook-form.com/), react-markdown |
| **Tests**       | [Vitest](https://vitest.dev/) with happy-dom                    |

## Structure

```
src/
├── game/           # The game without React
│   ├── domain/     # Rules: fish, bites, tension, the fight, wear
│   ├── engine/     # The scene: rendering, effects, tackle, input
│   └── managers/   # The time and the weather
├── components/     # Pages and their parts; the shared ones are in UI/
├── hooks/          # audio, core, game, ui
├── queries/        # TanStack Query: reading and changing data
├── services/       # Requests to the API, sockets
├── store/          # Redux slices
├── common/         # Configs of fish, lakes and gear, types, utils
├── router/, layouts/, http/, providers/
└── assets/         # Pictures and music
```

- `game/domain` knows nothing of the screen, so the tests can play whole fights.
- The scene tells the rest of the game what has happened through callbacks (`hooks/game/scene-callbacks.ts`), and what changes every frame through `GameEvents`, past React.
- The configs in `common/configs/game` repeat the prices and the limits of the server. `tests/server-parity.test.ts` fails when they differ.

## State

| Slice           | What it keeps                                                     |
| :-------------- | :---------------------------------------------------------------- |
| `authSlice`     | Whether the player has signed in, and who it is                   |
| `gameSlice`     | The lake, the phase of fishing, the catch or the loss             |
| `onlineSlice`   | The connection, the chat of the lake, how many are at every lake  |
| `settingsSlice` | Sound, language, online mode, notifications, own time and weather |
| `uiSlice`       | The screen, toasts, the open profile and conversation             |
| `newsSlice`     | Which news has been read                                          |

All that belongs to the player comes from the API through `queries/`. Buying, selling, equipping and the like show their result at once and correct it by the answer.

## Playing Online

With the online mode on, the client connects to the `/chat` and `/game` namespaces of the [online server](../online_server/README.md): the chat and the catches at the lake, friends and messages, the time and weather common to all. With it off, or when there is no connection, the game goes on: only the common things are missing.

Sockets sign in with the cookie of the session. When the session is refreshed, they connect again (`services/socket.service.ts`).

## Getting Started

```bash
yarn install
cp .env.example .env
yarn dev
```

| Variable                 | Example                 |
| :----------------------- | :---------------------- |
| `VITE_API_URL`           | `http://localhost:5000` |
| `VITE_ONLINE_SERVER_URL` | `http://localhost:5001` |

The game opens at `http://localhost:5173`. Sign-in needs the running API.

## Scripts

| Command                            | Description                                         |
| :--------------------------------- | :-------------------------------------------------- |
| `yarn dev`                         | Dev server                                          |
| `yarn build`                       | Lint, types and the production build                |
| `yarn preview`                     | Open the production build locally                   |
| `yarn test` / `test:watch`         | Tests                                               |
| `yarn test:types`                  | Types of the tests                                  |
| `yarn lint` / `lint:fix`           | ESLint                                              |
| `yarn format` / `format:check`     | Prettier                                            |
| `yarn knip`                        | Unused code and dependencies                        |
| `yarn convert`                     | Pictures to WebP                                    |
| `yarn align:night`, `measure:lake` | For a new lake: see [NEW_LAKE.md](docs/NEW_LAKE.md) |

Every text goes to both languages. `yarn translations:check` in the root finds the missing and the unused ones.

## Documentation

- [A new lake](docs/NEW_LAKE.md)
- [Commands of the debug terminal](docs/CLIENT_IN_GAME_TERMINAL_COMMANDS.md)

## License

The source code is available under the [PolyForm Noncommercial License 1.0.0](../LICENSE.md): you may read, change and share it for any noncommercial purpose. Commercial use needs a separate license: <atmosphoria.software@gmail.com>.

The art, the sounds and the name "Fishoria" are not covered by this license. See [NOTICE.md](../NOTICE.md) for details.
