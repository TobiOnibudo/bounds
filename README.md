# Bounds

**A shadow-mode investing agent.**

Bounds connects to brokerage data through SnapTrade, proposes hypothetical trades, checks every proposal against a user-defined mandate, simulates the portfolio impact, and records the result. **Simulation only: Bounds never places trades and is not investment advice.**

## Live demo

Deployment is not included in this repository because production SnapTrade, Neon, OpenAI, and Vercel credentials belong to the operator. After deployment, add the stable production URL here.

To try it: sign in with SnapTrade, save a mandate, open the portfolio, and run the agent. The app requests only `openid read`; no order endpoint or trading scope exists in the codebase.

## Architecture

```text
SnapTrade OAuth (openid read)
        ↓
normalized portfolio snapshot
        ↓
bounded OpenAI proposal (store: false)
        ↓
deterministic policy checks + simulation
        ↓
immutable decision record + audit event
```

Next.js App Router owns the UI and thin route handlers. Framework-free code in `src/domain/` handles money, allocation, simulation, schemas, and policy checks. Server-only modules isolate OAuth, sessions, OpenAI, and Neon/Drizzle. The agent-run transaction writes the fresh snapshot, decision, and audit event together.

## Key decisions and tradeoffs

- **The model proposes; code decides.** Structured Outputs narrows the shape, strict Zod validation treats it as untrusted, and deterministic checks alone produce the result.
- **Fail closed.** Missing prices or cash, stale data, model failures, refusals, invalid output, and provider failures cannot produce an allowed trade.
- **Integer money, decimal quantities.** Money is stored and calculated in integer cents. `decimal.js` handles fractional shares and conversions without binary floating-point arithmetic. Allocation uses basis points with deterministic largest-remainder rounding.
- **Shadow mode by design.** Bounds asks SnapTrade for `openid read`, never `trade`, and includes a test that fails if order-placement symbols appear under `src/`.
- **History over mutation.** Mandate saves insert versions. Decisions reference the exact version used and a Postgres trigger rejects decision updates and deletes.
- **One account, USD only.** The demo deliberately avoids unsafe FX assumptions and multi-account consolidation. Missing or unsupported values remain unavailable rather than becoming zero.

### Current SnapTrade documentation note

The original tech spec stated that OAuth was read-only. Current [SnapTrade OAuth documentation](https://docs.snaptrade.com/docs/oauth-apps) now describes a beta `trade` scope. Bounds intentionally does not request it. The OAuth guide also documents Bearer-token calls while some API reference forms still emphasize API-key credential fields; Bounds follows the OAuth guide and omits `clientId`, `consumerKey`, `userId`, and `userSecret` from account requests.

## Vision and roadmap

**Why this exists.** Many self-directed investors know the basics but burn out on the constant stream of small decisions. The larger idea is an agent that continuously observes a portfolio, weighs alternatives—including doing nothing—and acts only inside an explicit user-set mandate, escalating anything ambiguous.

**What Bounds is today.** Bounds is the smallest, safest slice of that idea: read-only brokerage data, a structured mandate, and a shadow-mode agent whose proposals are checked by deterministic code and stored as immutable decisions. It never trades.

**Design principles carried forward.** The model proposes and code decides. If a check cannot complete, the answer is no. The mandate cannot widen silently. History is never rewritten.

**What I would explore next with SnapTrade’s APIs (none of this is built yet):**

1. **Not built yet:** an order-intent state machine with idempotency and reconciliation on a trading-capable integration.
2. **Not built yet:** webhook- and event-driven monitoring instead of a manual run button.
3. **Not built yet:** richer evidence sources feeding a bounded classification step.
4. **Not built yet:** an evaluation harness comparing rules-only, plain-model, and bounded-agent baselines.
5. **Not built yet:** multi-account support.

Live execution would also require regulatory review, which is why this version remains in shadow mode.

## SnapTrade developer-experience feedback

- The OAuth guide is unusually clear about discovery, PKCE, rotating refresh tokens, OIDC verification, and Bearer authentication.
- The main OAuth guide uses `GET /accounts`, while account reference pages can foreground Commercial/Personal API-key fields and a newer `/accounts/all` operation. OAuth-specific examples directly on each account endpoint would remove ambiguity.
- Machine-readable `llms.txt`, `llms-full.txt`, and OpenAPI resources are excellent. A small OAuth-only SDK example for accounts, balances, and positions would further reduce hand-written boundary schemas.
- The explicit freshness metadata on positions is valuable. Equivalent response examples that show partial failures and multi-currency balances together would make safe normalization easier.

## Local development

Prerequisites: Node.js 20.9 or newer, pnpm 9, Docker Desktop, a SnapTrade OAuth test app, and an OpenAI API project. Neon is only required for production; local development uses the included PostgreSQL container.

```bash
pnpm install
pnpm db:local:up
cp .env.example .env.local
pnpm db:local:migrate
pnpm dev
```

For local Docker Postgres, set `DATABASE_URL` and `DATABASE_URL_UNPOOLED` in `.env.local` to `postgresql://bounds:bounds_local@127.0.0.1:5434/bounds`. Stop the database with `pnpm db:local:down`.

Register `http://127.0.0.1:3000/oauth/snaptrade/callback` exactly in SnapTrade and open the app at `http://127.0.0.1:3000`.

Quality commands:

```bash
pnpm typecheck
pnpm lint
pnpm format:check
pnpm test
pnpm build
```

Tests include every policy rule and boundary, financial rounding, proposal validation, SnapTrade normalization, mandate history, database transaction rollback, database-enforced decision immutability, protected user deletion, and a no-order-code assertion. Husky and lint-staged apply linting and formatting before commits; GitHub Actions runs every quality command on pushes and pull requests.

## Environment

Copy `.env.example` to `.env.local`. No variable is public or prefixed `NEXT_PUBLIC_`.

| Variable                        | Purpose                                                |
| ------------------------------- | ------------------------------------------------------ |
| `SNAPTRADE_OAUTH_CLIENT_ID`     | Confidential OAuth client ID                           |
| `SNAPTRADE_OAUTH_CLIENT_SECRET` | Confidential OAuth client secret                       |
| `SNAPTRADE_OAUTH_REDIRECT_URI`  | Exact registered callback URL                          |
| `SESSION_SECRET`                | At least 32 characters; encrypts the HTTP-only session |
| `DATABASE_URL`                  | Pooled Neon runtime URL                                |
| `DATABASE_URL_UNPOOLED`         | Direct URL used only by Drizzle commands               |
| `OPENAI_API_KEY`                | Server-only OpenAI API key                             |
| `OPENAI_MODEL`                  | Structured Outputs-capable model identifier            |
| `DATA_FRESHNESS_MAX_MINUTES`    | Optional freshness limit; defaults to 15               |

## Database and migrations

Drizzle migrations under `drizzle/` are the schema source of truth. Runtime access uses `drizzle-orm/neon-serverless` over WebSockets because the agent write requires an interactive transaction; migrations use the unpooled connection.

```bash
pnpm db:generate
pnpm db:migrate
pnpm db:studio
```

Do not run migrations from a request handler. Neon Free can scale to zero, so the first request after inactivity may be slower; warm the demo before sharing it.

## Vercel deployment

1. Push this repository to GitHub and import it into Vercel as `bounds` or the nearest available name.
2. Add Neon Postgres from the Vercel Marketplace on the Free plan. Choose a region near `iad1`, the app’s configured Vercel function region.
3. Confirm the integration provides pooled and direct URLs, and map them to `DATABASE_URL` and `DATABASE_URL_UNPOOLED` if its generated names differ.
4. Set the remaining variables for Production and Preview. Do not expose any through `NEXT_PUBLIC_` names.
5. Deploy once to obtain the stable production URL.
6. Register `https://<your-app>.vercel.app/oauth/snaptrade/callback` under SnapTrade OAuth Apps and set `SNAPTRADE_OAUTH_REDIRECT_URI` to the exact same string.
7. Run `pnpm db:migrate` against the production direct URL from a trusted machine or CI, then redeploy.
8. Test sign-in, refresh, mandate save, an allowed and blocked run, pause/resume, logout, and data deletion end to end.

OAuth callbacks should be tested on the stable production URL or locally; changing Vercel preview URLs will not match a registered callback.

## Security and privacy

- OAuth uses authorization code, PKCE S256, state, nonce, OIDC signature/issuer/audience verification, rotating refresh tokens, and discovery metadata. Tokens live only in an encrypted, HTTP-only, same-site session cookie and are never logged or stored in Postgres.
- SnapTrade requests use only the Bearer token. Bounds does not register SnapTrade users or handle `userSecret` values.
- Database access is server-only. Connection strings never reach browser code, and the Neon Data API is not used.
- OpenAI receives holdings (ticker, quantity, supplied price, and weight), cash, the mandate, and an optional ticker. It receives no tokens, user identifiers, account identifiers, or account numbers. Responses use `store: false`.
- Normalized snapshots exclude account numbers and raw provider payloads. The database stores local user IDs, the opaque verified SnapTrade subject, mandate versions, normalized snapshots, decisions, pause state, and minimal audit events.
- A Postgres trigger rejects direct `UPDATE` and `DELETE` operations on decisions. The explicit `delete_bounds_user` function is the only deletion bypass; it cascades user data and leaves an anonymous receipt with no user identifier.
- No secret belongs in Git. If one is ever committed, revoke and rotate it immediately rather than relying on history rewriting.

## License

[MIT](LICENSE)
