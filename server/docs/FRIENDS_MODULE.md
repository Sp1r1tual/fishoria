# 🤝 Fishoria API: Friends Module

Friend requests, the list of friends, blocked players and the search for players by name. Messages between friends live on the online server.

## 🚀 Key Features

- **One row per pair**: `friendships` keeps two players in one row, whoever has asked. `userAId` is always the smaller id, and the database checks it, so a pair cannot get two rows.
- **Mutual requests**: if both players ask each other, even at the same moment, they become friends.
- **Limit**: a player may send a request while they have fewer than 100 friends and sent requests together. Requests from others do not count.
- **Blocking**: it ends the friendship or the request, and neither of the two can send a new one. The blocked player does not find the other in the search and is not told why. The client also hides their messages in the chat of a lake.
- **Privacy**: only the name, avatar, role and level are given away, never the email. The catches are shown to friends only.

## 📡 Endpoints

All of them need a signed-in player. `GET /friends` and every `POST` answer with all four lists: `{ friends, incoming, outgoing, blocked }`.

| Method | Path                     | Description                                                    |
| :----- | :----------------------- | :------------------------------------------------------------- |
| `GET`  | `/friends`               | The lists                                                      |
| `GET`  | `/friends/search`        | Up to 20 players by a part of the name (`query`, 2–20 symbols) |
| `GET`  | `/friends/:userId/stats` | The catches of a friend by lakes, to compare with one's own    |
| `POST` | `/friends/add`           | Send a request, or agree if the other player has asked first   |
| `POST` | `/friends/accept`        | Accept a request                                               |
| `POST` | `/friends/remove`        | End a friendship, decline a request or take one's own back     |
| `POST` | `/friends/block`         | Block a player                                                 |
| `POST` | `/friends/unblock`       | Unblock a player                                               |

The body of every `POST` is `{ "userId": "<uuid>" }`.

## 🟢 The Online Server

The API does not know who is in the game and cannot tell the client anything by itself, so the rest goes through the `/chat` namespace: who is online, messages between friends and the notice that the lists have changed. See the events in `online_server/README.md`.

Messages are kept in `direct_messages`, the last 100 of every pair. They belong to the friendship and are deleted together with it.

## 💡 Developer Tip

After a change the client sends `friends:notify`, and the other player asks for the lists again at once. Without a connection to the online server the client asks for them once a minute.
