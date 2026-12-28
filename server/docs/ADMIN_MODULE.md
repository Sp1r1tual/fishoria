# 🛡 Fishoria API: Admin Module

The Admin module is the panel for moderators at `/admin`: a server-rendered page in Ukrainian with four sections.

## 🚀 Sections

- **Огляд**: players, visits and catches, subscribers, bans and the size of the database. The numbers are those of the weekly report (`ReportEntity`). Without the database the page still opens, only without the numbers.
- **Технічні роботи**: closes the game to players, now or in a while, and opens it again. See [CLOSURE_MODULE.md](CLOSURE_MODULE.md).
- **Гравці**: search by a part of the name or email or by the whole ID, the list of the banned, a ban for a term or forever.
- **Документація**: renders the markdown files of the server `docs/` directory.

Anyone else sees only the sign-in form there. An account that signs in with Google has no password: sign in to the game in the same browser, the panel uses the same cookies.

## 📡 Endpoints

| Method | Path                                | Description                                      | Access    |
| :----- | :---------------------------------- | :----------------------------------------------- | :-------- |
| `GET`  | `/admin`                            | The panel, or the sign-in form                   | Public    |
| `GET`  | `/admin/api/docs-content/:filename` | Render a markdown doc file to HTML               | Moderator |
| `GET`  | `/admin/api/players`                | Find players: `query`, `banned=true`, 30 at most | Moderator |
| `POST` | `/admin/closure`                    | Close the game, or change what the players see   | Moderator |
| `POST` | `/admin/closure/end`                | Open the game, or cancel the planned closing     | Moderator |
| `POST` | `/admin/ban`                        | Ban a user (optional expiration)                 | Moderator |
| `POST` | `/admin/unban`                      | Unban a user                                     | Moderator |

"Moderator" is JWT authentication and the `MODERATOR` role (`@Roles('MODERATOR')` + `RolesGuard`).

## 📦 DTOs

- **BanUserDto**: `userId`, `reason`, `expiresAt?` (in the future; the ban then expires automatically)
- **UnbanUserDto**: `userId`
- **FindPlayersDto**: `query?`, `banned?`
- **CloseGameDto**: see [CLOSURE_MODULE.md](CLOSURE_MODULE.md)

## 💡 Notes

- The root route (`GET /`) redirects to `/admin`.
- The scripts in `templates/*.script.ts` go to the browser as text (`Function.toString()`): they must not use anything outside the function, except types.
- Names come from players: the scripts put them on the page only as text (`textContent`).
