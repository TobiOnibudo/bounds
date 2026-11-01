# Local development

## Prerequisites

- Node.js 20.9 or newer
- pnpm 9
- Docker Desktop with Docker Compose
- A SnapTrade OAuth app for authenticated portfolio flows
- An OpenAI API key for portfolio suggestions

The public landing page, interactive demo, and health endpoint do not require provider credentials.

## Start the app

Run these commands from the `bounds` directory:

```bash
pnpm install
pnpm db:local:up
cp .env.example .env.local
pnpm db:local:migrate
pnpm dev
```

On PowerShell, use `Copy-Item .env.example .env.local` instead of `cp`.

Open:

- App: `http://127.0.0.1:3000`
- Interactive demo: `http://127.0.0.1:3000/demo`
- Health check: `http://127.0.0.1:3000/api/health`

## Environment variables

| Variable                        | Used for                                                       |
| ------------------------------- | -------------------------------------------------------------- |
| `SNAPTRADE_OAUTH_CLIENT_ID`     | SnapTrade OAuth client ID                                      |
| `SNAPTRADE_OAUTH_CLIENT_SECRET` | SnapTrade OAuth client secret                                  |
| `SNAPTRADE_OAUTH_REDIRECT_URI`  | Exact OAuth callback URL                                       |
| `SESSION_SECRET`                | Encrypting the HTTP-only session cookie; minimum 32 characters |
| `DATABASE_URL`                  | Pooled runtime Postgres connection                             |
| `DATABASE_URL_UNPOOLED`         | Direct Postgres connection for migrations                      |
| `OPENAI_API_KEY`                | Server-side key used for portfolio suggestions                 |
| `OPENAI_MODEL`                  | Responses API model with Structured Outputs support            |
| `DATA_FRESHNESS_MAX_MINUTES`    | Maximum accepted portfolio age; defaults to 15 minutes         |

Generate a session secret:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Never commit `.env.local`.

## Local database

Docker exposes Postgres on `127.0.0.1:5434`. The default URLs in `.env.example` already match it.

```bash
pnpm db:local:up
pnpm db:local:migrate
pnpm db:local:down
```

Drizzle migrations in `drizzle/` are the schema source of truth. Generate a new migration after an intentional schema change with `pnpm db:generate`.

## SnapTrade callback

Register this exact local callback in the SnapTrade OAuth application:

```text
http://127.0.0.1:3000/oauth/snaptrade/callback
```

Use `127.0.0.1` consistently. OAuth redirect URLs must match exactly. Bounds requests only `openid read` and contains no order-placement flow.

## Product flows to verify

1. Open `/demo` and produce one accepted and one blocked result.
2. Sign in through SnapTrade and confirm the portfolio loads.
3. Create and switch between named policy profiles.
4. Save a profile to activate its guardrails.
5. Check a specific trade and confirm the verdict appears inline.
6. Run a portfolio review and inspect the AI proposal.
7. Open the full decision record and confirm its checks and simulation.
8. Verify pause/resume, logout, and data deletion.

Policy profile names and inactive profile drafts are stored in the browser. Saving a profile creates a server-side mandate version and makes those guardrails active. Decisions retain the exact saved version they used.

## Quality checks

```bash
pnpm typecheck
pnpm lint
pnpm format:check
pnpm test
pnpm build
```

The test suite covers policy boundaries, money calculations, portfolio normalization, decision validation, database rollback and immutability, protected deletion, and the guarantee that no order-placement code exists.

## Common issues

### OAuth returns an error

Confirm the callback in SnapTrade exactly matches `SNAPTRADE_OAUTH_REDIRECT_URI`, then restart the app after changing `.env.local`.

### Portfolio data cannot be reviewed

Bounds fails closed when cash, prices, or freshness information is unavailable. Refresh the portfolio and inspect the account connection.

### A specific ticker is always blocked

The current policy engine requires an instrument price from the connected portfolio snapshot. New or unresolved instruments cannot be safely calculated and are blocked.

### Port 3000 is busy

Run `pnpm dev -- --port 3001` and register the matching SnapTrade callback before testing OAuth.
