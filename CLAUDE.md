# Fishoria

`client` (React, Vite, Pixi), `server` (Nest API), `online_server` (Nest, Socket.IO). Each has its own `node_modules`; use `yarn`.

## Save tokens

- Work in this folder. No clones, worktrees or copies of `node_modules`: the disk is slow, and merging back costs more than it saves.
- Search with `grep` first, then read only the lines you need. Do not print whole files, styles or `translation.json`, and do not read a file again after your own edit.
- Cut the output of commands: `| tail`, `| grep -E "FAIL|Tests "`, `git diff --stat`.
- Reuse what exists (`components/UI`, `hooks`, `common/utils`) instead of writing a similar part.
- While working, run only the tests of what you change (`npx vitest run tests/<file>`). Run everything once, before a commit. Small changes of styles or texts need no tests.
- Look at the page in a browser only when the look has changed: one phone and one desktop size, small screenshots, several steps in one call.
- No subagents and no long reports unless asked. Answer briefly.

## Rules

- The local `.env` files lead to the live database. Never run `migrate dev`, `migrate reset`, `db push` or a seed. Only `prisma migrate deploy`, and only when asked.
- `schema.prisma` is the same in both servers. After a change run `prisma generate` in each.
- Every text goes to both `uk` and `en`. Check: `node scripts/check_translations.cjs`.
- Commit straight to `main`, only when asked; push only when asked. The scope is always there: `feat(client):`, `fix(server):`, and `(repo)` when several parts change.
