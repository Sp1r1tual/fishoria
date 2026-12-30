# 📰 Fishoria API: News Module

The News module is designed for managing game announcements, news, and updates.

## 🚀 Key Features

- **Multilingual support**: Each news item can have translations in multiple languages (`uk`, `en`). The system automatically returns the correct version based on the requested language.
- **Publication status**: Players see only news with `isPublished`. News is published at once; to hide one, change the field in the database.
- **Media**: Image support for each news item via `imageUrl`.
- **Cache**: The list is kept in Redis for 10 minutes for each language (`cache:news:<lang>`) and dropped when news is created.
- **Pages**: With `page` and `limit` the answer is `{ data, hasMore }`, without them the whole list.
- **Newsletter**: Subscribers get fresh news by email, see [SCHEDULED_TASKS.md](SCHEDULED_TASKS.md).
- **Language query parameter**: Language can be specified via `?lang=` query parameter.
- **Role-based creation**: Only users with the `MODERATOR` role can create news.

## 🛠 Technical Details

### 1. Localization (`mapLocalized`)

Like other modules, news items use a `NewsTranslation` table.
The module's distinctive feature is the `mapLocalized` method, which:

1. Takes the first available translation from the result set (already filtered by language at the database query level).
2. Substitutes empty strings if no translation is found, so the frontend doesn't break.
3. Returns a flat object with direct `title` and `content` fields instead of `translations: [...]`.

### 2. Language Filtering

News endpoints support language selection via query parameter:

- `GET /news?lang=uk` – returns news with Ukrainian translations.
- `GET /news?lang=en` – returns news with English translations.
- If no `lang` parameter is provided, defaults to `en`.

### 3. Creating News

When creating a news item via `POST /news`, the system accepts objects with translations:

```json
{
  "title": { "uk": "Заголовок", "en": "Title" },
  "content": { "uk": "Текст", "en": "Text" },
  "imageUrl": "https://..."
}
```

This allows creating a news item for all language versions of the site in a single request. The system iterates over all keys in the `title` object to determine the available languages and creates a `NewsTranslation` record for each.

> At least the languages `uk` and `en` are known; any other key is refused.

### 4. Ordering

Published news is returned sorted by `createdAt` in descending order (newest first).

## 📡 Endpoints

| Method | Path        | Description                      | Access    |
| :----- | :---------- | :------------------------------- | :-------- |
| `GET`  | `/news`     | List of all published news items | Public    |
| `GET`  | `/news/:id` | Details of a specific news item  | Public    |
| `POST` | `/news`     | Create a new news item           | Moderator |

### Query Parameters

- `lang` (optional) – `uk` or `en`. Anything else counts as `en`.
- `page`, `limit` (optional, list only) – numbers from 1.

## 📦 Schemas

- **NewsResponseDto**: Describes a news object with localized `title` and `content` fields, plus `id`, `imageUrl`, `isPublished`, `createdAt`, `updatedAt`.

## 💡 Developer Tip

The moderators' panel has no form for news: send `POST /news`, for example from `/docs`. Always provide both languages (`uk`, `en`) to ensure the best experience for all players. The news creation requires the `MODERATOR` role – use `@Roles('MODERATOR')` decorator with `RolesGuard`.
