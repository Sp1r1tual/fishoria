# The Debug Terminal

For moderators only: it opens on a lake together with the readings of the scene.

## How to Toggle

Press `` ` ``, `'` or `ё` on a lake, or the `</>` button of the bottom bar.

## Terminal Features

- **Command History**: Use `↑` and `↓` arrow keys to navigate previous commands.
- **Auto-scroll**: The terminal automatically scrolls to the latest output.
- **Visual Feedback**: Success, error, and info logs are color-coded (Success, Error, Info, Cmd).

## Available Commands

### Environment

With the online mode on, these change the time and weather **for all players**; with it off, only for yourself.

- `weather <clear|cloudy|rain>`
  - _Example:_ `weather rain`
- `time [0–23 | reset]`
  - Sets the hour. `reset` brings the usual time back, and without an argument it shows the time now.
  - _Example:_ `time 12`

### Economics

- `add-money [user id] <amount>`
  - Gives coins to you or, with an id, to another player: up to 1,000,000 at once.
  - _Example:_ `add-money 50000`

### Utility

- `help`
  - Displays a list of available commands.
- `clear`
  - Wipes the current terminal session logs.
- `exit`
  - Closes the debug shell.

---

### Shortcuts

- `Enter` : Execute current command.
- `↑` / `↓` : Cycle command history.
- `` ` `` : Close the terminal.

### Security

The terminal is only hidden from players; the servers check the `MODERATOR` role of the session for every command.
