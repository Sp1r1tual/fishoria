# 🔐 Fishoria API: Auth Module

The Auth module implements a hybrid authentication system designed to work with both web clients and mobile applications.

## 🚀 Key Features

- **Hybrid authentication**: Support for `httpOnly` Cookies for web and `Bearer` tokens for mobile devices.
- **Refresh token rotation**: The system automatically invalidates the used Refresh token and issues a new pair when refreshing a session (Security Best Practice).
- **Google OAuth**: Built-in support for social authentication via Google with full OAuth2 redirect flow.
- **CSRF Protection**: Automatic protection for Cookie-based requests and bypass for clients using Bearer tokens. CSRF tokens are generated via middleware and validated by a global guard.
- **Localized errors**: The server returns i18n keys (e.g., `landing.auth.errors.*`), allowing the frontend to display errors in the user's language.
- **Instant ban (Redis)**: Every login and JWT validation checks the user's ban status via Redis, allowing immediate access revocation for blocked users across all devices.
- **Two-step activation**: Account activation system via email link with redirect to the client URL.
- **Password reset**: Full access recovery flow via email tokens with token verification step.
- **Role-based access**: `UserRole` enum (`PLAYER`, `MODERATOR`) with `@Roles` decorator and `RolesGuard` for endpoint-level authorization.

## 🛠 Technical Details

### 1. Hybrid Guard (`JwtAuthGuard` + `JwtStrategy`)

The strategy checks for a token in the following order:

1. Cookie named `Authentication` (extracted first)
2. `Authorization: Bearer <token>` header

On every successful JWT validation, the strategy asks `BanService`. A banned player is refused with `403 ACCOUNT_BANNED:::<reason>`.

### 2. CSRF Protection (Middleware + Guard)

CSRF protection is implemented as a two-part system:

- **`CsrfMiddleware`**: Applied globally, generates a random `XSRF-TOKEN` cookie (`httpOnly: false`) on the first request so the frontend (Axios) can read it.
- **`CsrfGuard`**: A global guard that validates the `x-xsrf-token` header against the `XSRF-TOKEN` cookie for all mutating requests (`POST`, `PATCH`, `DELETE`).

CSRF validation is skipped in the following cases:

- `GET`, `HEAD`, `OPTIONS` requests.
- Requests with `Authorization: Bearer` header (mobile apps).
- Public routes: `/auth/login`, `/auth/register`, `/auth/resend-activation`, `/auth/forgot-password`, `/auth/verify-reset-token`, `/auth/reset-password`, `/auth/refresh`, `/newsletter/unsubscribe`. The path is compared exactly.

### 3. Cookie Configuration

Cookies are configured differently based on the environment:

| Property   | Development | Production      |
| :--------- | :---------- | :-------------- |
| `httpOnly` | `true`      | `true`          |
| `secure`   | `false`     | `true`          |
| `sameSite` | `lax`       | `none`          |
| `domain`   | –           | `COOKIE_DOMAIN` |

Two cookies are set: `Authentication` (access token, shorter TTL) and `Refresh` (refresh token, longer TTL).

### 4. Instant Ban Mechanism

The bans live in the database, and Redis (`ban:<userId>` with the reason) only answers sooner. If Redis does not answer, the database is asked.

Ban with expiration support: when banning a user, `expiresAt` can be provided. The Redis key lives until the ban ends, but at most 7 days; a longer or permanent ban is checked again in the database at every login. Banning also revokes all active refresh tokens.

### 5. Google OAuth Flow

1. `GET /auth/google` – Redirects to Google consent screen (uses the `passport-google-oauth20` strategy).
2. `GET /auth/google/callback` – Google redirects back; the server creates or updates the user, sets cookies, and redirects to `CLIENT_URL`.
3. Google users are auto-activated (`isActivated: true`), and their avatar + display name are populated from the Google profile.

### 6. Password Reset Flow

1. `POST /auth/forgot-password` – generates a reset token, stores it in `PasswordResetToken` table (with `userAgent`, `ip`, `expiresAt`), sends email with a link pointing to `CLIENT_URL/reset-password?token=...`.
2. `POST /auth/verify-reset-token` – verifies the token hasn't expired.
3. `POST /auth/reset-password` – validates token, hashes new password, updates the user, and deletes all reset tokens for that user in a single transaction.

### 7. Account Activation

An account that has not been activated for a day is deleted; a reminder comes before that (see [SCHEDULED_TASKS.md](SCHEDULED_TASKS.md)). `POST /auth/resend-activation` sends a new link, and answers the same whether or not there is such an account.

`GET /auth/activate/:link` – looks up the user by `activationLink`, sets `isActivated: true`, clears the link, and redirects to `CLIENT_URL/welcome?activated=true`. On failure – redirects with `?activationError=true`.

## 📡 Endpoints

| Method | Path                       | Description                              | Access      |
| :----- | :------------------------- | :--------------------------------------- | :---------- |
| `POST` | `/auth/register`           | Register a new fisherman                 | Public      |
| `POST` | `/auth/resend-activation`  | Send the activation link again           | Public      |
| `POST` | `/auth/login`              | Login (sets the cookies)                 | Public      |
| `POST` | `/auth/logout`             | Logout (clears cookies, revokes refresh) | User        |
| `POST` | `/auth/refresh`            | Refresh session (rotates tokens)         | Cookie/Body |
| `GET`  | `/auth/activate/:link`     | Activate email via link (redirect)       | Public      |
| `GET`  | `/auth/google`             | Initiate Google OAuth login              | Public      |
| `GET`  | `/auth/google/callback`    | Google OAuth callback (redirect)         | Public      |
| `POST` | `/auth/forgot-password`    | Request password reset email             | Public      |
| `POST` | `/auth/verify-reset-token` | Verify password reset token validity     | Public      |
| `POST` | `/auth/reset-password`     | Set new password using reset token       | Public      |

> Note: banning/unbanning is handled by the **Admin module**, not the Auth controller.

See [ADMIN_MODULE.md](ADMIN_MODULE.md) for `/admin/*` endpoints.

### Rate Limits

- `/auth/forgot-password`, `/auth/reset-password`, `/auth/register`: 5 requests per minute.
- `/auth/login`, `/auth/refresh`, `/auth/verify-reset-token`: 10 requests per minute.
- `/auth/resend-activation`: 3 requests per minute.

They are counted in Redis, together for all copies of the server.

## 📦 Schemas & DTOs

- **RegisterDto**: `email` (valid email), `password` (8–72 chars), `username` (3–20 chars), `language` (optional, `en`/`uk`, defaults to `en`).
- **LoginDto**: `email`, `password`.
- **ForgotPasswordDto**: `email`, `language`.
- **ResetPasswordDto**: `token`, `password`.
- **GoogleAuthPayloadDto**: `googleId`, `email`, `displayName`, `picture`.

## 📦 Dependencies

- `@nestjs/jwt`: For token generation and validation.
- `@upstash/redis`: For fast ban status checks.
- `passport-jwt`: Core authentication strategy.
- `passport-google-oauth20`: Google OAuth strategy.
- `passport-local`: Local email/password strategy.
- `bcrypt`: Password hashing (salt rounds: 10).
- `ms`: Human-readable duration parsing.
