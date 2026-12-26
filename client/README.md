# Fishoria – Client

**The frontend application for the interactive web-based fishing simulator.** Built with React 19 and PixiJS 8 for a smooth and engaging fishing experience directly in your browser.

---

## About the Client

This repository contains the client-side code for Fishoria. It combines a custom WebGL game engine (built on PixiJS) with a modern React UI to deliver high-fidelity fishing gameplay. The architecture separates the game engine (rendering, physics, fish behavior) from the application layer (state, routing, API), enabling both to evolve independently.

---

## Features

- **Dynamic Game World** – real-time WebGL rendering of lakes, weather effects, and underwater ecosystems via PixiJS 8
- **Realistic Fishing Mechanics** – interactive bite detection, line tension physics, reeling simulation, snag mechanics, and catch results
- **Advanced Fish AI** – steering behaviors, depth preferences, bait attraction, and species-specific activity patterns
- **Dynamic Weather** – rain, clouds, wind, and day/night cycles that affect gameplay and audio atmosphere
- **Full Economy UI** – shop, inventory, equipment, and keepnet management with real-time updates
- **Player Dashboard** – statistics, achievements, quest progress, and lake diary
- **Profile Customization** – personalized player profiles with custom avatar uploads (Supabase storage) and local persistence for quick switching
- **Immersive Audio** – Web Audio API with ambient tracks, SFX, and volume control (iOS-compatible via GainNodes)
- **Premium UI/UX** – responsive design with smooth CSS transitions, skeleton loading, and scroll-reveal animations
- **Multi-language Support** – full localization (Ukrainian / English) via i18next with dynamic language switching
- **Touch-Friendly** – universal Pointer Events for seamless gameplay on tablets and mobile devices
- **Real-time Multiplayer & Chat** – live global chat and catch notifications powered by Socket.io
- **Debug Terminal** – in-game command shell for testing and moderation

---

## Tech Stack

| Category          | Technology                                                                         |
| :---------------- | :--------------------------------------------------------------------------------- |
| **UI Framework**  | [React 19](https://react.dev/) with React Compiler (auto-memoization)              |
| **Bundler**       | [Vite 8](https://vite.dev/) with Rolldown                                          |
| **Rendering**     | [PixiJS 8](https://pixijs.com/) – WebGL 2D graphics engine                         |
| **State**         | [Redux Toolkit](https://redux-toolkit.js.org/) – global game state                 |
| **Data Fetching** | [TanStack Query v5](https://tanstack.com/query) – server state, caching, mutations |
| **Routing**       | [React Router 7](https://reactrouter.com/)                                         |
| **i18n**          | [i18next](https://www.i18next.com/)                                                |
| **Forms**         | [React Hook Form](https://react-hook-form.com/)                                    |
| **Content**       | [React Markdown](https://github.com/remarkjs/react-markdown) – rich text rendering |
| **Real-time**     | [Socket.io Client](https://socket.io/) – WebSocket communication                   |
| **Language**      | TypeScript 5                                                                       |

---

## State Management

### Redux Slices (Global UI State)

| Slice           | Responsibilities                                         |
| :-------------- | :------------------------------------------------------- |
| `authSlice`     | Authentication state, tokens, login status               |
| `gameSlice`     | Active lake, fishing state, cast position, current catch |
| `settingsSlice` | Audio volume, language preference, UI preferences        |
| `uiSlice`       | Modal visibility, active panel, navigation state         |
| `newsSlice`     | Cached news items, read status                           |

### TanStack Query (Server State)

All server interactions go through `queries/` hooks which handle:

- **Optimistic updates** – inventory and catch results update the UI instantly before the server confirms
- **Automatic retry** – failed requests are retried with exponential backoff
- **Cache invalidation** – mutations automatically refetch affected queries
- **Loading states** – skeleton loaders powered by `react-loading-skeleton`

---

## Real-time Architecture

The client communicates with the **Online Server** via WebSockets (Socket.io) to provide a shared experience.

### Socket Instances

- **Status Socket** – tracked globally via `useServerStatus` hook to detect server availability and wake up the instance (e.g., on Render).
- **Chat Socket** – established only when the player enters a lake. Handles messages and "catch events" (notifying others when you land a fish).

### Connection States

The UI reacts to the `online.connectionStatus` state:

- `online` – all real-time features enabled.
- `offline` – fallback to single-player mode.
- `connecting` / `error` – visual indicators in HUD and settings.

---

## Getting Started

### 1. Installation

```bash
cd client
yarn install
```

### 2. Environment Variables

```bash
cp .env.example .env
```

Configure the API URLs:

```dotenv
VITE_API_URL=http://localhost:5000
VITE_ONLINE_SERVER_URL=http://localhost:5001
```

### 3. Development Mode

```bash
yarn dev
```

The application will be available at `http://localhost:5173`.

### 4. Production Build

```bash
yarn build
yarn preview  # Preview locally
```

---

## Available Scripts

| Command                  | Description                       |
| :----------------------- | :-------------------------------- |
| `yarn dev`               | Start Vite dev server with HMR    |
| `yarn build`             | Lint + compile + production build |
| `yarn preview`           | Preview production build locally  |
| `yarn test`              | Run unit tests (Vitest)           |
| `yarn test:types`        | Type-check the tests              |
| `yarn lint` / `lint:fix` | ESLint check / auto-fix           |
| `yarn format`            | Format with Prettier              |
| `yarn format:check`      | Check formatting without changes  |
| `yarn convert`           | Convert images to WebP (sharp)    |
| `yarn knip`              | Detect unused code & dependencies |

---

## License

The source code is available under the [PolyForm Noncommercial License 1.0.0](../LICENSE.md): you may read, change and share it for any noncommercial purpose. Commercial use needs a separate license: <atmosphoria.software@gmail.com>.

The art, the sounds and the name "Fishoria" are not covered by this license. See [NOTICE.md](../NOTICE.md) for details.
