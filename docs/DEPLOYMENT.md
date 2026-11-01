# Deploying Bounds to Vercel

Bounds is configured as a Next.js Vercel project with Node.js functions in `iad1`. Neon Postgres is recommended because the runtime already uses the Neon serverless driver.

## 1. Prepare the repository

Before deploying:

```bash
pnpm install --frozen-lockfile
pnpm typecheck
pnpm test
pnpm build
```

Commit `pnpm-lock.yaml`, `vercel.json`, and every migration under `drizzle/`.

## 2. Create the Vercel project

Import the Git repository into Vercel.

- If the Git repository root is `bounds`, keep the Vercel Root Directory empty.
- If the parent `snaptrade_project` directory is the imported repository, set Root Directory to `bounds`.
- Framework preset: Next.js
- Install command: `pnpm install --frozen-lockfile`
- Build command: `pnpm build`

These values are also committed in `vercel.json`. Vercel detects the pinned pnpm version from `package.json`.

## 3. Provision Postgres

Create a Neon database directly or install a Postgres provider through the Vercel Marketplace. New Vercel projects use external Marketplace Postgres providers; the former first-party Vercel Postgres product is no longer offered.

Choose a Neon region near Vercel region `iad1`, then configure:

- `DATABASE_URL`: pooled connection string for the running application
- `DATABASE_URL_UNPOOLED`: direct connection string for Drizzle migrations

Both production URLs should require TLS.

Run migrations from a trusted local terminal or CI environment, not from a request handler:

```powershell
$env:DATABASE_URL_UNPOOLED = "postgresql://..."
pnpm db:migrate
Remove-Item Env:\DATABASE_URL_UNPOOLED
```

## 4. Configure environment variables

Add every variable from `.env.example` under Vercel Project Settings → Environment Variables.

Required for the authenticated app:

```text
SNAPTRADE_OAUTH_CLIENT_ID
SNAPTRADE_OAUTH_CLIENT_SECRET
SNAPTRADE_OAUTH_REDIRECT_URI
SESSION_SECRET
DATABASE_URL
DATABASE_URL_UNPOOLED
OPENAI_API_KEY
OPENAI_MODEL
DATA_FRESHNESS_MAX_MINUTES
```

Use Secret values for credentials. None of these variables should use the `NEXT_PUBLIC_` prefix. Redeploy after adding or changing an environment variable because existing deployments do not receive later changes.

For Preview deployments, the public pages and `/demo` work normally. Authenticated OAuth should use a stable production or custom domain because each preview has a different hostname.

## 5. Configure the production OAuth callback

Deploy once to obtain the stable hostname, then register this exact callback in SnapTrade:

```text
https://YOUR_DOMAIN/oauth/snaptrade/callback
```

Set `SNAPTRADE_OAUTH_REDIRECT_URI` to the identical value and redeploy. Keep the requested scopes at `openid read`; do not add the trading scope.

## 6. Verify the deployment

Check these routes first:

- `/api/health` returns `status: ok`
- `/demo` produces both Accepted and Blocked results
- `/` loads without authentication

Then verify the authenticated flow:

1. Sign in through SnapTrade.
2. Load and refresh the connected portfolio.
3. Save and activate a policy profile.
4. Run an accepted specific trade.
5. Run a blocked specific trade and confirm the failure reason appears inline.
6. Run a portfolio suggestion.
7. Open decision history and a full decision record.
8. Test pause/resume, logout, and data deletion.

## 7. Custom domain and production checks

When adding a custom domain, update both the SnapTrade callback and `SNAPTRADE_OAUTH_REDIRECT_URI`, then redeploy. Warm the application before a presentation because a free database may scale to zero while idle.

Useful checks:

```bash
curl https://YOUR_DOMAIN/api/health
```

Review Vercel Function logs for OAuth, provider, or database errors. The agent route exports a 75-second maximum duration for the bounded OpenAI request and database transaction.

## Vercel CLI alternative

The dashboard import is the simplest path. For CLI deployment:

```bash
pnpm dlx vercel link
pnpm dlx vercel env pull .env.local
pnpm dlx vercel
pnpm dlx vercel --prod
```

Do not commit the generated `.vercel/` directory or downloaded environment files.
