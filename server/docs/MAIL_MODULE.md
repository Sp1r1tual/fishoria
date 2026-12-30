# 📧 Fishoria API: Mail Module

Sends letters to players through Gmail, in Ukrainian or English: the language is that of the account.

## 📬 Letters

| Method                         | When                                                | A failure           |
| :----------------------------- | :-------------------------------------------------- | :------------------ |
| `sendActivationMail`           | After registration, and when the player asks again  | Error to the player |
| `sendPasswordResetMail`        | The player asks for a new password                  | Error to the player |
| `sendPasswordChangedMail`      | The password has been changed                       | Only logged         |
| `sendBanMail`, `sendUnbanMail` | A moderator has banned or unbanned the player       | Only logged         |
| `sendActivationReminder`       | The account is about to be deleted as not activated | Only logged         |
| `sendNews`, `sendComeback`     | The newsletter, only to those who have agreed       | Only logged         |
| `sendReport`                   | Weekly, to the owner of the game, in Ukrainian      | Only logged         |

The last three rows are sent on schedule: see [SCHEDULED_TASKS.md](SCHEDULED_TASKS.md).

## 🛠 Technical Details

- **Transport**: Nodemailer with the Gmail service, `SMTP_USER` and `SMTP_PASSWORD`. The password is an App Password of the Google account, not its own one.
- **Who receives**: every method takes the player (`email`, `language`, `username?`), so a letter always knows its language.
- **Templates**: `templates/letters.ts` holds the texts with the subjects of both languages, `templates/layout.ts` the common look (`renderLetter`). Whatever came from a player or a moderator goes through `escapeHtml`.
- **Links**: activation leads to `{API_URL}/auth/activate/{link}`, a password reset to `{CLIENT_URL}/reset-password?token={token}`, unsubscribing to `{API_URL}/newsletter/unsubscribe`.

## 💡 Developer Tip

A letter that the player waits for uses `sendRequired`, which throws. Anything else uses `send`, which returns whether the letter has left: an action must not fail because of a letter about it.
