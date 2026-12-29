# Fishoria

`client` (React, Vite, Pixi), `server` (Nest API), `online_server` (Nest, Socket.IO). Each has its own `node_modules`; use `yarn`.

## Save tokens

- Work in this folder: no clones, worktrees or copies of `node_modules`.
- `grep` first, then read only the lines you need. Never print whole files or `translation.json`, nor re-read after your own edit.
- Cut command output: `| tail`, `| grep -E "FAIL|Tests "`, `git diff --stat`.
- Reuse `components/UI`, `hooks`, `common/utils`.
- Run only the tests of what you change (`npx vitest run tests/<file>`), none for small style or text changes; all once before a commit.
- Browser only when the look changed: one phone and one desktop size, small screenshots, steps in one call.
- No subagents or long reports unless asked. Answer briefly.

## Rules

- Local `.env` files lead to the live database. Never run `migrate dev`, `migrate reset`, `db push` or a seed; `prisma migrate deploy` only when asked.
- `schema.prisma` is the same in both servers; after a change run `prisma generate` in each.
- No code comments unless critical: a reason or a trap the code cannot show.
- Every text goes to both `uk` and `en`; check with `node scripts/check_translations.cjs`.
- Commit (straight to `main`) and push only when asked. Always with a scope: `feat(client):`, `fix(server):`, `(repo)` for several parts.
