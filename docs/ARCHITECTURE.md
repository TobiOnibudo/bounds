# Architecture and safety model

## System overview

```text
SnapTrade OAuth (`openid read`)
            ↓
normalized portfolio snapshot
            ↓
specific trade ───────────────┐
portfolio review → AI proposal├→ deterministic policy engine
                              ↓
                      Accepted / Blocked
                              ↓
                  simulation + decision record
```

The application uses the Next.js App Router. Route handlers and server-only modules own OAuth, sessions, provider requests, OpenAI, and database access. Framework-independent code under `src/domain/` owns financial calculations, proposal validation, portfolio simulation, and policy enforcement.

## Two review paths

### Specific trade

The user supplies action, ticker, shares, and price. Bounds constructs that proposal directly and sends it to the deterministic policy engine. OpenAI is not called.

### Portfolio review

Bounds sends a normalized, minimal portfolio summary and the active guardrails to OpenAI. The response must match a strict Structured Outputs schema. It remains an untrusted proposal until deterministic checks pass.

## Policy profiles

The browser can keep multiple named profiles for comparison and editing. Saving the selected profile writes a new immutable mandate version to Postgres; that version becomes active. Decisions reference the exact mandate version used at evaluation time.

Profile metadata and inactive drafts currently use browser storage. This keeps the database model small, but profiles do not synchronize across devices. A future multi-device implementation should promote profiles to first-class database records while retaining versioned configurations.

## Policy checks

The engine checks permitted actions, excluded symbols, known instruments, maximum order value, available cash or shares, post-trade position concentration, minimum cash reserve, snapshot freshness, and data completeness.

Every check runs for a trade. A proposal is accepted only when all applicable checks pass. Missing information, stale data, provider failures, model failures, and invalid model output fail closed.

## Money and simulation

Money is represented in integer cents. Fractional quantities use `decimal.js`. Allocation percentages use basis points and deterministic rounding. Simulations operate on normalized snapshots and never call an order endpoint.

## Persistence

The agent transaction stores:

1. the normalized portfolio snapshot,
2. the exact proposal,
3. every policy check,
4. the outcome and simulation,
5. a minimal audit event.

Database protections make decision records insert-only. User deletion goes through an explicit privileged function and leaves only an anonymous deletion receipt.

## Security boundaries

- OAuth uses authorization code, PKCE S256, state, nonce, and OIDC verification.
- Provider tokens live only in an encrypted HTTP-only session cookie.
- Bounds requests only SnapTrade `openid read` scopes.
- No order-placement endpoint or trade scope exists in the application.
- Database and API credentials are server-only.
- OpenAI receives normalized holdings, cash, guardrails, and no brokerage credentials or account numbers.
- OpenAI requests use `store: false`.
- Preview deployments should not be used for OAuth because their callback hostname changes.

## Runtime and deployment

Vercel runs the Next.js application in `iad1`. Runtime database access uses the pooled Neon serverless connection. Drizzle migrations use the direct connection and run separately from deployments.

The agent route allows up to 75 seconds for a bounded model request plus the database transaction. The public `/api/health` endpoint intentionally does not touch providers or Postgres; it proves that the deployed Next.js runtime is responding.

## Important limitations

- Simulation only; no trading.
- One connected account and USD assumptions.
- Policy profile drafts are local to one browser until saved.
- New instruments without a usable snapshot price are blocked.
- No webhook-driven monitoring.
- No regulatory or suitability determination.
