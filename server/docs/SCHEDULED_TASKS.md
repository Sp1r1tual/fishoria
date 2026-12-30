# ⏰ Fishoria API: Scheduled Tasks

The host (Vercel) calls these addresses by the schedules of `vercel.json`, in Kyiv time. `CronGuard` lets in only a request with `CRON_SECRET`; without the variable the tasks do not run.

| Path                                    | When          | What it does                                                      |
| :-------------------------------------- | :------------ | :---------------------------------------------------------------- |
| `GET /maintenance/old-avatars`          | Daily, 6:00   | Deletes the pictures of deleted accounts from the storage         |
| `GET /maintenance/activation-reminders` | Daily, 16:00  | Reminds those whose account will soon be deleted as not activated |
| `GET /newsletter/send`                  | Daily, 17:00  | Sends the newsletter                                              |
| `GET /maintenance/weekly-report`        | Mondays, 9:00 | Sends the numbers of the week to the owner of the game            |

One more task lives in the database itself: `cleanup_database()` runs daily at 3:00 UTC and, among the rest, deletes accounts that have not been activated for a day.

A run stops by itself after 40 seconds, before the host stops it. The rest goes the next day.

## 📰 Newsletter

Only for those who have agreed: a row in `newsletter_subscriptions` is the consent, no row means no letters. A player gets at most one letter a day:

- **News**, when something has been published since the last letter and not more than 14 days ago.
- **"The fish miss you"**, once, when the player has been away for 21 days.

The mark of what has been sent moves before the letter leaves, and back if it fails, so two runs at once do not send it twice. After three failures the run stops. While the game is closed for works, nothing is sent.

| Method | Path                      | Description                               | Access  |
| :----- | :------------------------ | :---------------------------------------- | :------ |
| `GET`  | `/newsletter`             | `{ isSubscribed }`                        | User    |
| `POST` | `/newsletter`             | `{ isSubscribed }`: agree or refuse       | User    |
| `GET`  | `/newsletter/unsubscribe` | The page from the letter: `user`, `token` | By link |
| `POST` | `/newsletter/unsubscribe` | Unsubscribe; mail programs call it too    | By link |

The token of the link is signed with `JWT_SECRET`, so changing the secret breaks the links of old letters.
